import AVFoundation
import AVKit
import Foundation
import StreamyfinAether
import UIKit

/// The PlayerEngine faces over AetherEngine (through the StreamyfinAether wrapper, which keeps the
/// engine's FFmpeg apart from MPVKit's). The chrome speaks mpv's track ids, 1-based per type in
/// stream order with external files last; this engine translates them to stream indexes.
///
/// AetherEngine owns what mpv leaves to the host: the display mode switch on tvOS, the audio
/// session per playback and AVKit's subtitle renditions for picture in picture and AirPlay. So this
/// engine never reports an HDR mode for the chrome to write display criteria from.
///
/// AetherEngine is main-actor bound, and so is this engine. The chrome calls the engine faces on
/// main only, which the preconcurrency conformance checks at run time.
@MainActor
final class AetherPlayerEngine: NSObject, @preconcurrency PlayerEngine {
	weak var delegate: PlayerEngineDelegate?
	private(set) var intendedPlayState = false

	private let playback: AetherPlayback
	private let subtitleOverlay = AetherSubtitleOverlay()
	private let nowPlayingManager = MPVNowPlayingManager.shared
	private weak var container: UIView?
	private var config: VideoLoadConfig?
	private var isShutDown = false
	private var tookMediaSession = false
	private var position: Double = 0
	private var duration: Double = 0
	private var speed: Double = 1
	private var zoomedToFill = false
	private var pendingSubtitleId: Int?
	private var pendingAudioId: Int?
	private var externalSubtitleIndexes: [Int] = []
	#if os(iOS)
	private var pipController: AVPictureInPictureController?
	private var pictureInPictureAutoStartEnabled = false
	private var pipObservation: NSKeyValueObservation?
	#endif

	/// Called with the failure before it reaches the delegate; answers true when it handled it
	/// (the fallback engine moves the item to mpv), and the delegate then hears nothing.
	var onFailure: ((AetherFailure) -> Bool)?

	private(set) var pictureInPictureStopIsRestore = false
	private(set) var isPictureInPictureStopping = false
	private(set) var isPictureInPictureStarting = false

	var backgroundPlayback = true {
		didSet {
			guard backgroundPlayback != oldValue else { return }
			if backgroundPlayback {
				setupRemoteCommands()
			} else if tookMediaSession {
				nowPlayingManager.cleanupRemoteCommands()
				nowPlayingManager.clear()
			}
		}
	}

	init(playback: AetherPlayback) {
		self.playback = playback
		super.init()
		wireCallbacks()
	}

	/// Nil where AetherEngine cannot run: before iOS / tvOS 17.4, or when the engine fails to build.
	static func make() -> AetherPlayerEngine? {
		guard let playback = try? AetherPlayback() else { return nil }
		return AetherPlayerEngine(playback: playback)
	}

	private func wireCallbacks() {
		playback.onTimeChange = { [weak self] position, duration, buffered in
			guard let self, !self.isShutDown else { return }
			self.position = position
			if duration > 0 { self.duration = duration }
			self.delegate?.engine(
				self, didUpdateProgress: position, duration: self.duration,
				cacheSeconds: max(0, buffered - position))
			self.subtitleOverlay.update(time: position)
		}
		playback.onPlayingChange = { [weak self] playing in
			guard let self, !self.isShutDown else { return }
			self.delegate?.engine(self, didChangePause: !playing)
			self.syncNowPlaying(isPlaying: playing)
		}
		playback.onBufferingChange = { [weak self] buffering in
			guard let self, !self.isShutDown else { return }
			self.delegate?.engine(self, didChangeLoading: buffering)
		}
		playback.onReady = { [weak self] in
			guard let self, !self.isShutDown, let config = self.config else { return }
			self.applyPendingTracks()
			self.delegate?.engine(self, didChangeLoading: false)
			self.delegate?.engine(self, didLoad: config)
			self.delegate?.engine(self, didBecomeReadyToSeek: true)
			self.delegate?.engine(self, didBecomeTracksReady: true)
		}
		playback.onVideoFormat = { [weak self] format in
			guard let self, !self.isShutDown else { return }
			let range: PlaybackVideoFormat.Range
			switch format.range {
			case .sdr: range = .sdr
			case .hdr10: range = .hdr10
			case .hdr10Plus: range = .hdr10Plus
			case .dolbyVision: range = .dolbyVision
			case .hlg: range = .hlg
			}
			self.delegate?.engine(
				self,
				didReportVideoFormat: PlaybackVideoFormat(
					range: range, dolbyVisionProfile: format.dolbyVisionProfile, width: format.width,
					height: format.height))
		}
		playback.onTracksChange = { [weak self] in
			guard let self, !self.isShutDown else { return }
			self.delegate?.engine(self, didBecomeTracksReady: true)
		}
		playback.onEnded = { [weak self] in
			guard let self, !self.isShutDown else { return }
			self.delegate?.engineDidReachEnd(self)
		}
		playback.onFailure = { [weak self] failure in
			guard let self, !self.isShutDown else { return }
			if self.onFailure?(failure) == true { return }
			self.delegate?.engine(self, didFailWithError: failure.message)
		}
		playback.onCues = { [weak self] cues in
			self?.subtitleOverlay.setCues(cues)
		}
	}

	// MARK: Lifecycle

	func start() throws {}

	func loadVideo(config: VideoLoadConfig, force: Bool) {
		if !force, let current = self.config, current.url == config.url, current.isLive == config.isLive {
			return
		}
		self.config = config
		position = config.startPosition ?? 0
		pendingSubtitleId = config.initialSubtitleId
		pendingAudioId = config.initialAudioId
		externalSubtitleIndexes = []
		intendedPlayState = config.autoplay
		subtitleOverlay.setCues([])
		delegate?.engine(self, didChangeLoading: true)
		if backgroundPlayback { setupRemoteCommands() }
		playback.load(
			url: config.url,
			headers: config.headers ?? [:],
			startPosition: config.startPosition,
			autoplay: config.autoplay,
			audioStreamIndex: nil,
			subtitleStreamIndex: nil,
			externalSubtitles: (config.externalSubtitles ?? []).compactMap(URL.init(string:)),
			isLive: config.isLive,
			bufferSeconds: config.bufferSeconds
		)
	}

	func play() {
		intendedPlayState = true
		playback.play()
		syncNowPlaying(isPlaying: true)
	}

	func pause() {
		intendedPlayState = false
		playback.pause()
		syncNowPlaying(isPlaying: false)
	}

	func destroy() {
		guard !isShutDown else { return }
		playback.stop(final: false)
	}

	func shutdown() {
		guard !isShutDown else { return }
		isShutDown = true
		#if os(iOS)
		pipObservation = nil
		pipController?.stopPictureInPicture()
		pipController = nil
		#endif
		playback.stop(final: true)
		if tookMediaSession {
			nowPlayingManager.cleanupRemoteCommands()
			nowPlayingManager.clear()
		}
	}

	deinit {
		let playback = self.playback
		let shut = isShutDown
		if !shut {
			Task { @MainActor in playback.stop(final: true) }
		}
	}

	// MARK: Transport

	func seekTo(position: Double, exact: Bool) {
		self.position = position
		syncNowPlaying(isPlaying: intendedPlayState)
		playback.seek(to: position, exact: exact)
	}

	func seekBy(offset: Double) {
		let target = max(0, duration > 0 ? min(position + offset, duration) : position + offset)
		seekTo(position: target, exact: false)
	}

	func requestSeek(to position: Double) {
		if let delegate { delegate.engine(self, requestsSeekTo: position) } else { seekTo(position: position) }
	}

	func requestPlaying(_ playing: Bool) {
		if let delegate { delegate.engine(self, requestsPlaying: playing) } else if playing { play() } else { pause() }
	}

	func requestSeek(by offset: Double) {
		if let delegate { delegate.engine(self, requestsSeekBy: offset) } else { seekBy(offset: offset) }
	}

	func setSpeed(speed: Double) {
		self.speed = speed
		playback.setRate(speed)
	}

	func setMute(_ muted: Bool) { playback.setMuted(muted) }
	func getSpeed() -> Double { speed }
	func isPaused() -> Bool { playback.isPaused }
	func getCurrentPosition() -> Double { position }
	func getDuration() -> Double { duration }

	// MARK: Now Playing

	private func setupRemoteCommands() {
		guard backgroundPlayback, !isShutDown else { return }
		tookMediaSession = true
		nowPlayingManager.setupRemoteCommands(
			playHandler: { [weak self] in self?.requestPlaying(true) },
			pauseHandler: { [weak self] in self?.requestPlaying(false) },
			toggleHandler: { [weak self] in
				guard let self else { return }
				self.requestPlaying(!self.intendedPlayState)
			},
			seekHandler: { [weak self] time in self?.requestSeek(to: time) },
			skipForward: { [weak self] interval in self?.requestSeek(by: interval) },
			skipBackward: { [weak self] interval in self?.requestSeek(by: -interval) }
		)
	}

	func setNowPlayingMetadata(_ metadata: [String: String], artworkHeaders: [String: String]?) {
		guard backgroundPlayback else { return }
		nowPlayingManager.setMetadata(
			title: metadata["title"],
			artist: metadata["artist"],
			albumTitle: metadata["albumTitle"],
			artworkUrl: metadata["artworkUri"],
			artworkHeaders: artworkHeaders
		)
	}

	private func syncNowPlaying(isPlaying: Bool) {
		guard backgroundPlayback, tookMediaSession else { return }
		nowPlayingManager.updatePlayback(position: position, duration: duration, isPlaying: isPlaying)
	}

	func setSkipIntervals(forward: Double, backward: Double) {
		nowPlayingManager.setSkipIntervals(forward: forward, backward: backward)
	}

	// MARK: Tracks (mpv ids: 1-based per type, stream order, external files last)

	private static func ordered(_ tracks: [AetherTrack]) -> [AetherTrack] {
		tracks.sorted { lhs, rhs in
			if lhs.isExternal != rhs.isExternal { return !lhs.isExternal }
			return lhs.streamIndex < rhs.streamIndex
		}
	}

	private func streamIndex(forMpvId id: Int, in tracks: [AetherTrack]) -> Int? {
		let list = Self.ordered(tracks)
		guard id >= 1, id <= list.count else { return nil }
		return list[id - 1].streamIndex
	}

	private func mpvId(forStreamIndex index: Int?, in tracks: [AetherTrack]) -> Int {
		guard let index, let position = Self.ordered(tracks).firstIndex(where: { $0.streamIndex == index }) else {
			return 0
		}
		return position + 1
	}

	private func dictionaries(_ tracks: [AetherTrack], selected: Int?, audio: Bool) -> [[String: Any]] {
		Self.ordered(tracks).enumerated().map { offset, track in
			var entry: [String: Any] = [
				"id": offset + 1,
				"codec": track.codec,
				"external": track.isExternal,
				"selected": track.streamIndex == selected,
			]
			if !track.name.isEmpty { entry["title"] = track.name }
			if let language = track.language { entry["lang"] = language }
			if audio { entry["channels"] = track.channels }
			return entry
		}
	}

	private func applyPendingTracks() {
		if let id = pendingAudioId, let index = streamIndex(forMpvId: id, in: playback.audioTracks),
		   index != playback.activeAudioStreamIndex {
			playback.selectAudio(streamIndex: index)
		}
		pendingAudioId = nil
		if let id = pendingSubtitleId {
			if id < 0 {
				playback.clearSubtitle()
			} else if let index = streamIndex(forMpvId: id, in: playback.subtitleTracks) {
				playback.selectSubtitle(streamIndex: index)
			}
		}
		pendingSubtitleId = nil
	}

	func getSubtitleTracks(completion: @escaping ([[String: Any]]) -> Void) {
		completion(dictionaries(playback.subtitleTracks, selected: playback.activeSubtitleStreamIndex, audio: false))
	}

	func setSubtitleTrack(_ trackId: Int) {
		guard let index = streamIndex(forMpvId: trackId, in: playback.subtitleTracks) else {
			pendingSubtitleId = trackId
			return
		}
		playback.selectSubtitle(streamIndex: index)
	}

	func disableSubtitles() {
		playback.clearSubtitle()
		subtitleOverlay.setCues([])
	}

	func getCurrentSubtitleTrack(completion: @escaping (Int) -> Void) {
		completion(mpvId(forStreamIndex: playback.activeSubtitleStreamIndex, in: playback.subtitleTracks))
	}

	func addSubtitleFile(url: String, select: Bool) {
		guard let fileURL = URL(string: url) else { return }
		let index = playback.addExternalSubtitle(url: fileURL, headers: config?.headers ?? [:], select: select)
		externalSubtitleIndexes.append(index)
	}

	func getAudioTracks(completion: @escaping ([[String: Any]]) -> Void) {
		completion(dictionaries(playback.audioTracks, selected: playback.activeAudioStreamIndex, audio: true))
	}

	func setAudioTrack(_ trackId: Int) {
		guard let index = streamIndex(forMpvId: trackId, in: playback.audioTracks) else {
			pendingAudioId = trackId
			return
		}
		playback.selectAudio(streamIndex: index)
	}

	func getCurrentAudioTrack(completion: @escaping (Int) -> Void) {
		completion(mpvId(forStreamIndex: playback.activeAudioStreamIndex, in: playback.audioTracks))
	}

	func setAudioDelay(_ seconds: Double) { playback.setAudioDelay(seconds) }
	// mpv's audio filters; AetherEngine shapes audio through its own options, not wired yet.
	func setVolumeBoost(_ percent: Int) {}
	func setDialogueBoost(_ enabled: Bool) {}
	func setMonoDownmix(_ enabled: Bool) {}

	// MARK: Rendering

	func attachVideo(to container: VideoContainer) {
		self.container = container
		playback.view.frame = container.bounds
		container.addSubview(playback.view)
		subtitleOverlay.frame = container.bounds
		container.addSubview(subtitleOverlay)
		#if os(iOS)
		reconcilePictureInPicture()
		#endif
	}

	/// Takes the picture and the overlay out of the container, for the engine that replaces this one.
	func detachVideo() {
		playback.view.removeFromSuperview()
		subtitleOverlay.removeFromSuperview()
	}

	func layoutVideo(frame: CGRect, scale: CGFloat) {
		playback.view.frame = frame
		subtitleOverlay.frame = frame
		subtitleOverlay.videoSize = playback.videoSize
	}

	var videoBounds: CGRect { playback.view.bounds }

	func syncSubtitleLayerFrame() {
		subtitleOverlay.videoSize = playback.videoSize
		subtitleOverlay.setNeedsLayout()
	}

	func setSubtitlePosition(_ position: Int) { subtitleOverlay.bottomPercent = Double(100 - min(max(position, 0), 100)) }
	func setSubtitleScale(_ scale: Double) { subtitleOverlay.scale = scale }
	func setSubtitleDelay(_ seconds: Double) { playback.setSubtitleDelay(seconds) }
	func setSubtitleMarginY(_ margin: Int) { subtitleOverlay.marginY = CGFloat(margin) }
	func setSubtitleAlignX(_ alignment: String) {}
	func setSubtitleAlignY(_ alignment: String) {}
	func setSubtitleFontSize(_ size: Int) { subtitleOverlay.fontSize = CGFloat(size) }
	func setSubtitleStyle(config: [String: Any]) {}
	func setSubtitleBackgroundColor(_ color: String) {}
	func setSubtitleBorderStyle(_ style: String) {}
	func setSubtitleAssOverride(_ mode: String) {}

	func setZoomedToFill(_ zoomed: Bool) {
		zoomedToFill = zoomed
		playback.setZoomedToFill(zoomed)
	}

	func isZoomedToFill() -> Bool { zoomedToFill }

	func getTechnicalInfo(completion: @escaping ([String: Any]) -> Void) {
		completion(playback.technicalInfo)
	}

	// MARK: Picture in Picture

	func setPictureInPictureAutoStartEnabled(_ enabled: Bool) {
		#if os(iOS)
		pictureInPictureAutoStartEnabled = enabled
		pipController?.canStartPictureInPictureAutomaticallyFromInline = enabled
		#endif
	}

	func setPictureInPictureHostVisible(_ visible: Bool) {
		#if os(iOS)
		if visible { reconcilePictureInPicture() }
		#endif
	}

	func startPictureInPicture() {
		#if os(iOS)
		reconcilePictureInPicture()
		pipController?.startPictureInPicture()
		#endif
	}

	func stopPictureInPicture() {
		#if os(iOS)
		pipController?.stopPictureInPicture()
		#endif
	}

	func isPictureInPictureSupported() -> Bool {
		#if os(iOS)
		return AVPictureInPictureController.isPictureInPictureSupported()
		#else
		return false
		#endif
	}

	func isPictureInPictureActive() -> Bool {
		#if os(iOS)
		return pipController?.isPictureInPictureActive ?? false
		#else
		return false
		#endif
	}

	#if os(iOS)
	/// PiP on the native route rides AVPlayer's own layer; the software route has none yet, and
	/// then the chrome hides the button.
	private func reconcilePictureInPicture() {
		guard pipController == nil, let layer = playback.playerLayer,
			  AVPictureInPictureController.isPictureInPictureSupported() else { return }
		let controller = AVPictureInPictureController(playerLayer: layer)
		controller?.delegate = self
		controller?.canStartPictureInPictureAutomaticallyFromInline = pictureInPictureAutoStartEnabled
		pipController = controller
	}
	#endif
}

#if os(iOS)
extension AetherPlayerEngine: @preconcurrency AVPictureInPictureControllerDelegate {
	func pictureInPictureControllerWillStartPictureInPicture(_ controller: AVPictureInPictureController) {
		isPictureInPictureStarting = true
		playback.pictureInPictureActive = true
		playback.setSystemDrawsSubtitles(true)
	}

	func pictureInPictureControllerDidStartPictureInPicture(_ controller: AVPictureInPictureController) {
		isPictureInPictureStarting = false
		delegate?.engine(self, didChangePictureInPicture: true)
	}

	func pictureInPictureController(
		_ controller: AVPictureInPictureController, failedToStartPictureInPictureWithError error: Error
	) {
		isPictureInPictureStarting = false
		playback.pictureInPictureActive = false
		playback.setSystemDrawsSubtitles(false)
	}

	func pictureInPictureControllerWillStopPictureInPicture(_ controller: AVPictureInPictureController) {
		isPictureInPictureStopping = true
	}

	func pictureInPictureControllerDidStopPictureInPicture(_ controller: AVPictureInPictureController) {
		isPictureInPictureStopping = false
		playback.pictureInPictureActive = false
		playback.setSystemDrawsSubtitles(false)
		delegate?.engine(self, didChangePictureInPicture: false)
		pictureInPictureStopIsRestore = false
	}

	func pictureInPictureController(
		_ controller: AVPictureInPictureController,
		restoreUserInterfaceForPictureInPictureStopWithCompletionHandler completionHandler: @escaping (Bool) -> Void
	) {
		pictureInPictureStopIsRestore = true
		completionHandler(true)
	}
}
#endif

/// Draws the cues AetherEngine publishes: text at the bottom, bitmaps where the source put them.
final class AetherSubtitleOverlay: UIView {
	var scale: Double = 1 { didSet { setNeedsLayout() } }
	var fontSize: CGFloat = 55 { didSet { setNeedsLayout() } }
	var marginY: CGFloat = 22 { didSet { setNeedsLayout() } }
	var bottomPercent: Double = 0 { didSet { setNeedsLayout() } }
	var videoSize: CGSize = .zero { didSet { if videoSize != oldValue { setNeedsLayout() } } }

	private var cues: [AetherCue] = []
	private var time: Double = 0
	private let label = UILabel()
	private var imageLayers: [CALayer] = []
	private var shownIds: [Int] = []

	override init(frame: CGRect) {
		super.init(frame: frame)
		isUserInteractionEnabled = false
		backgroundColor = .clear
		label.numberOfLines = 0
		label.textAlignment = .center
		label.textColor = .white
		label.layer.shadowColor = UIColor.black.cgColor
		label.layer.shadowOpacity = 1
		label.layer.shadowRadius = 2
		label.layer.shadowOffset = .zero
		addSubview(label)
	}

	required init?(coder: NSCoder) { fatalError("init(coder:) is not used") }

	func setCues(_ cues: [AetherCue]) {
		self.cues = cues
		refresh(force: true)
	}

	func update(time: Double) {
		self.time = time
		refresh(force: false)
	}

	private var activeCues: [AetherCue] {
		cues.filter { $0.start <= time && time < $0.end }
	}

	private func refresh(force: Bool) {
		let active = activeCues
		let ids = active.map(\.id)
		guard force || ids != shownIds else { return }
		shownIds = ids
		setNeedsLayout()
	}

	/// The rect the picture takes inside this view, aspect fit.
	private var pictureRect: CGRect {
		guard videoSize.width > 0, videoSize.height > 0, bounds.width > 0, bounds.height > 0 else { return bounds }
		let fit = min(bounds.width / videoSize.width, bounds.height / videoSize.height)
		let size = CGSize(width: videoSize.width * fit, height: videoSize.height * fit)
		return CGRect(x: (bounds.width - size.width) / 2, y: (bounds.height - size.height) / 2,
					  width: size.width, height: size.height)
	}

	override func layoutSubviews() {
		super.layoutSubviews()
		let active = activeCues
		let picture = pictureRect

		let text = active.compactMap { cue -> String? in
			if case let .text(string) = cue.content { return string }
			return nil
		}.joined(separator: "\n")
		// mpv's sub-font-size is in points at a 720 line screen; scale it to the picture.
		let points = max(12, fontSize * CGFloat(scale) * picture.height / 720)
		label.font = .systemFont(ofSize: points, weight: .semibold)
		label.text = text.isEmpty ? nil : text
		let width = picture.width * 0.9
		let size = label.sizeThatFits(CGSize(width: width, height: .greatestFiniteMagnitude))
		let bottom = picture.maxY - marginY * picture.height / 720 - CGFloat(bottomPercent) / 100 * picture.height
		label.frame = CGRect(x: picture.midX - size.width / 2, y: bottom - size.height,
							 width: size.width, height: size.height)

		imageLayers.forEach { $0.removeFromSuperlayer() }
		imageLayers = active.compactMap { cue -> CALayer? in
			guard case let .image(image, position) = cue.content else { return nil }
			let layer = CALayer()
			layer.contents = image
			layer.contentsGravity = .resizeAspect
			layer.frame = CGRect(
				x: picture.minX + position.minX * picture.width,
				y: picture.minY + position.minY * picture.height,
				width: position.width * picture.width,
				height: position.height * picture.height)
			self.layer.addSublayer(layer)
			return layer
		}
	}
}
