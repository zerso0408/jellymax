import AVFoundation
import Foundation
import StreamyfinAether
import UIKit

/// What the JS hears when AetherEngine gave an item up and mpv took it over: the stable failure
/// tokens and what was playing, never the URL or its headers.
struct EngineFallbackReport {
	let failure: AetherFailure
	let position: Double
	let engineVersion: String

	var payload: [String: Any] {
		var payload: [String: Any] = [
			"from": "aether",
			"to": "mpv",
			"engineVersion": engineVersion,
			"kind": failure.kind,
			"message": failure.message,
			"route": failure.route,
			"videoFormat": failure.videoFormat,
			"beforeFirstFrame": failure.beforeFirstFrame,
			"position": position,
		]
		if let domain = failure.underlyingDomain { payload["underlyingDomain"] = domain }
		if let code = failure.underlyingCode { payload["underlyingCode"] = code }
		if let code = failure.ffmpegErrorCode { payload["ffmpegErrorCode"] = code }
		if let codec = failure.videoCodec { payload["videoCodec"] = codec }
		if let container = failure.container { payload["container"] = container }
		if let profile = failure.dolbyVisionProfile { payload["dolbyVisionProfile"] = profile }
		return payload
	}
}

/// AetherEngine first, mpv when it cannot play the item. The chrome holds this one engine
/// throughout: on a failure it builds mpv into the same video container and loads the item again
/// where it was, so the viewer sees a short reload rather than an error. It falls back once per
/// player: an mpv failure afterwards reaches the chrome as any mpv failure does.
@MainActor
final class FallbackPlayerEngine: NSObject, @preconcurrency PlayerEngine, @preconcurrency PlayerEngineDelegate {
	weak var delegate: PlayerEngineDelegate?

	private var active: PlayerEngine
	private(set) var hasFallenBack = false
	private let onFallback: (EngineFallbackReport) -> Void

	private weak var container: VideoContainer?
	private var lastLayout: (frame: CGRect, scale: CGFloat)?
	private var lastConfig: VideoLoadConfig?
	/// The rendering and transport settings the chrome gave, replayed onto mpv after a fallback.
	private var replays: [String: (PlayerEngine) -> Void] = [:]

	init(aether: AetherPlayerEngine, onFallback: @escaping (EngineFallbackReport) -> Void) {
		self.active = aether
		self.onFallback = onFallback
		super.init()
		aether.delegate = self
		aether.onFailure = { [weak self] failure in
			self?.fallBack(after: failure) ?? false
		}
	}

	private func remember(_ key: String, _ apply: @escaping (PlayerEngine) -> Void) {
		replays[key] = apply
		apply(active)
	}

	/// Moves the item to mpv. Answers false when it already did, so the failure reaches the chrome.
	private func fallBack(after failure: AetherFailure) -> Bool {
		guard !hasFallenBack, let config = lastConfig else { return false }
		hasFallenBack = true
		let position = active.getCurrentPosition()
		let wasPlaying = active.intendedPlayState
		let backgroundPlayback = active.backgroundPlayback
		Logger.shared.log(
			"AetherEngine gave up (\(failure.kind), \(failure.route)) at \(Int(position))s: falling back to mpv",
			type: "Warn")
		onFallback(EngineFallbackReport(failure: failure, position: position, engineVersion: AetherPlayback.version))

		let old = active
		old.delegate = nil
		old.shutdown()
		(old as? AetherPlayerEngine)?.detachVideo()

		let mpv = MPVPlayerEngine()
		mpv.delegate = self
		mpv.backgroundPlayback = backgroundPlayback
		if let container {
			mpv.attachVideo(to: container)
			if let lastLayout { mpv.layoutVideo(frame: lastLayout.frame, scale: lastLayout.scale) }
		}
		active = mpv
		do {
			try mpv.start()
		} catch {
			delegate?.engine(self, didFailWithError: "mpv failed to start after AetherEngine: \(error.localizedDescription)")
			return true
		}
		replays.values.forEach { $0(mpv) }
		var resumed = config
		resumed.startPosition = position > 1 ? position : config.startPosition
		resumed.autoplay = wasPlaying || config.autoplay
		mpv.loadVideo(config: resumed, force: true)
		return true
	}

	// MARK: Transport

	var intendedPlayState: Bool { active.intendedPlayState }
	func start() throws { try active.start() }

	func loadVideo(config: VideoLoadConfig, force: Bool) {
		lastConfig = config
		active.loadVideo(config: config, force: force)
	}

	func play() { active.play() }
	func pause() { active.pause() }
	func destroy() { active.destroy() }
	func shutdown() { active.shutdown() }
	func seekTo(position: Double, exact: Bool) { active.seekTo(position: position, exact: exact) }
	func seekBy(offset: Double) { active.seekBy(offset: offset) }
	func requestSeek(to position: Double) { active.requestSeek(to: position) }
	func requestPlaying(_ playing: Bool) { active.requestPlaying(playing) }
	func requestSeek(by offset: Double) { active.requestSeek(by: offset) }
	func setSpeed(speed: Double) { remember("speed") { $0.setSpeed(speed: speed) } }
	var canChangeSpeed: Bool { active.canChangeSpeed }
	func setMute(_ muted: Bool) { remember("mute") { $0.setMute(muted) } }
	func getSpeed() -> Double { active.getSpeed() }
	func isPaused() -> Bool { active.isPaused() }
	func getCurrentPosition() -> Double { active.getCurrentPosition() }
	func getDuration() -> Double { active.getDuration() }

	func setNowPlayingMetadata(_ metadata: [String: String], artworkHeaders: [String: String]?) {
		remember("nowPlaying") { $0.setNowPlayingMetadata(metadata, artworkHeaders: artworkHeaders) }
	}

	func setSkipIntervals(forward: Double, backward: Double) {
		remember("skip") { $0.setSkipIntervals(forward: forward, backward: backward) }
	}

	func getSubtitleTracks(completion: @escaping ([[String: Any]]) -> Void) { active.getSubtitleTracks(completion: completion) }
	func setSubtitleTrack(_ trackId: Int) { active.setSubtitleTrack(trackId) }
	func disableSubtitles() { active.disableSubtitles() }
	func getCurrentSubtitleTrack(completion: @escaping (Int) -> Void) { active.getCurrentSubtitleTrack(completion: completion) }
	func addSubtitleFile(url: String, select: Bool) { active.addSubtitleFile(url: url, select: select) }
	func getAudioTracks(completion: @escaping ([[String: Any]]) -> Void) { active.getAudioTracks(completion: completion) }
	func setAudioTrack(_ trackId: Int) { active.setAudioTrack(trackId) }
	func getCurrentAudioTrack(completion: @escaping (Int) -> Void) { active.getCurrentAudioTrack(completion: completion) }
	func setAudioDelay(_ seconds: Double) { remember("audioDelay") { $0.setAudioDelay(seconds) } }
	func setVolumeBoost(_ percent: Int) { remember("volumeBoost") { $0.setVolumeBoost(percent) } }
	func setDialogueBoost(_ enabled: Bool) { remember("dialogueBoost") { $0.setDialogueBoost(enabled) } }
	func setMonoDownmix(_ enabled: Bool) { remember("mono") { $0.setMonoDownmix(enabled) } }

	// MARK: Rendering

	var backgroundPlayback: Bool {
		get { active.backgroundPlayback }
		set { active.backgroundPlayback = newValue }
	}

	var pictureInPictureStopIsRestore: Bool { active.pictureInPictureStopIsRestore }
	var isPictureInPictureStopping: Bool { active.isPictureInPictureStopping }
	var isPictureInPictureStarting: Bool { active.isPictureInPictureStarting }

	func attachVideo(to container: VideoContainer) {
		self.container = container
		active.attachVideo(to: container)
	}

	func layoutVideo(frame: CGRect, scale: CGFloat) {
		lastLayout = (frame, scale)
		active.layoutVideo(frame: frame, scale: scale)
	}

	var videoBounds: CGRect { active.videoBounds }
	func syncSubtitleLayerFrame() { active.syncSubtitleLayerFrame() }

	func setPictureInPictureAutoStartEnabled(_ enabled: Bool) {
		remember("pipAuto") { $0.setPictureInPictureAutoStartEnabled(enabled) }
	}

	func setPictureInPictureHostVisible(_ visible: Bool) {
		remember("pipHost") { $0.setPictureInPictureHostVisible(visible) }
	}

	func startPictureInPicture() { active.startPictureInPicture() }
	func stopPictureInPicture() { active.stopPictureInPicture() }
	func isPictureInPictureSupported() -> Bool { active.isPictureInPictureSupported() }
	func isPictureInPictureActive() -> Bool { active.isPictureInPictureActive() }

	func setSubtitlePosition(_ position: Int) { remember("subPos") { $0.setSubtitlePosition(position) } }
	func setSubtitleScale(_ scale: Double) { remember("subScale") { $0.setSubtitleScale(scale) } }
	func setSubtitleDelay(_ seconds: Double) { remember("subDelay") { $0.setSubtitleDelay(seconds) } }
	func setSubtitleMarginY(_ margin: Int) { remember("subMargin") { $0.setSubtitleMarginY(margin) } }
	func setSubtitleAlignX(_ alignment: String) { remember("subAlignX") { $0.setSubtitleAlignX(alignment) } }
	func setSubtitleAlignY(_ alignment: String) { remember("subAlignY") { $0.setSubtitleAlignY(alignment) } }
	func setSubtitleFontSize(_ size: Int) { remember("subFont") { $0.setSubtitleFontSize(size) } }
	func setSubtitleStyle(config: [String: Any]) { remember("subStyle") { $0.setSubtitleStyle(config: config) } }
	func setSubtitleBackgroundColor(_ color: String) { remember("subBg") { $0.setSubtitleBackgroundColor(color) } }
	func setSubtitleBorderStyle(_ style: String) { remember("subBorder") { $0.setSubtitleBorderStyle(style) } }
	func setSubtitleAssOverride(_ mode: String) { remember("subAss") { $0.setSubtitleAssOverride(mode) } }
	func setZoomedToFill(_ zoomed: Bool) { remember("zoom") { $0.setZoomedToFill(zoomed) } }
	func isZoomedToFill() -> Bool { active.isZoomedToFill() }
	func getTechnicalInfo(completion: @escaping ([String: Any]) -> Void) { active.getTechnicalInfo(completion: completion) }

	// MARK: Delegate, passed on as this engine

	func engine(_ engine: TransportEngine, didLoad config: VideoLoadConfig) {
		delegate?.engine(self, didLoad: config)
	}

	func engine(_ engine: TransportEngine, didUpdateProgress position: Double, duration: Double, cacheSeconds: Double) {
		delegate?.engine(self, didUpdateProgress: position, duration: duration, cacheSeconds: cacheSeconds)
	}

	func engine(_ engine: TransportEngine, didChangePause isPaused: Bool) { delegate?.engine(self, didChangePause: isPaused) }
	func engine(_ engine: TransportEngine, didChangeLoading isLoading: Bool) { delegate?.engine(self, didChangeLoading: isLoading) }
	func engine(_ engine: TransportEngine, didBecomeReadyToSeek ready: Bool) { delegate?.engine(self, didBecomeReadyToSeek: ready) }
	func engine(_ engine: TransportEngine, didBecomeTracksReady ready: Bool) { delegate?.engine(self, didBecomeTracksReady: ready) }

	func engine(_ engine: TransportEngine, didChangePictureInPicture isActive: Bool) {
		delegate?.engine(self, didChangePictureInPicture: isActive)
	}

	func engine(_ engine: TransportEngine, didFailWithError message: String) { delegate?.engine(self, didFailWithError: message) }

	func engine(_ engine: TransportEngine, didDetectHDRMode mode: HDRMode, fps: Double) {
		delegate?.engine(self, didDetectHDRMode: mode, fps: fps)
	}

	func engineDidReachEnd(_ engine: TransportEngine) { delegate?.engineDidReachEnd(self) }

	func engine(_ engine: TransportEngine, didReportVideoFormat format: PlaybackVideoFormat) {
		delegate?.engine(self, didReportVideoFormat: format)
	}

	func engine(_ engine: TransportEngine, requestsSeekTo position: Double) {
		if let delegate { delegate.engine(self, requestsSeekTo: position) } else { active.seekTo(position: position) }
	}

	func engine(_ engine: TransportEngine, requestsSeekBy offset: Double) {
		if let delegate { delegate.engine(self, requestsSeekBy: offset) } else { active.seekBy(offset: offset) }
	}

	func engine(_ engine: TransportEngine, requestsPlaying playing: Bool) {
		if let delegate { delegate.engine(self, requestsPlaying: playing) } else if playing { active.play() } else { active.pause() }
	}
}
