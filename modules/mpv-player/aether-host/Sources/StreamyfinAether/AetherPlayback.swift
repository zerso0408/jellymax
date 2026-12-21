internal import AetherEngine
import AVFoundation
internal import Combine
import Foundation
import UIKit

/// A track as the host needs it: AetherEngine's own TrackInfo stays inside this framework, so the
/// pod that imports it never has to see the engine's module.
public struct AetherTrack: Equatable, Sendable {
    /// The FFmpeg stream index; external subtitle tracks start at 100 000.
    public let streamIndex: Int
    public let name: String
    public let codec: String
    public let language: String?
    public let channels: Int
    public let isDefault: Bool
    public let isForced: Bool
    public let isAtmos: Bool
    public let isExternal: Bool
}

/// A subtitle cue on screen now, in source time.
public struct AetherCue {
    public enum Content {
        case text(String)
        /// A bitmap cue: `position` is normalized to the source video frame.
        case image(CGImage, position: CGRect)
    }

    public let id: Int
    public let start: Double
    public let end: Double
    public let content: Content
}

/// Why a load or a session failed, in stable tokens: `kind` survives the device language and a
/// release, `message` is for a human. The source fields say what was being played.
public struct AetherFailure: Sendable {
    public let kind: String
    public let message: String
    public let underlyingDomain: String?
    public let underlyingCode: Int?
    public let ffmpegErrorCode: Int?
    /// The route the session had taken: loopback (AVPlayer), software, remoteBypass, none.
    public let route: String
    public let videoCodec: String?
    public let container: String?
    public let dolbyVisionProfile: Int?
    public let videoFormat: String
    /// True when it failed before the first frame: the host can still hand the item to another engine.
    public let beforeFirstFrame: Bool
}

/// The dynamic range the engine put on the display.
public enum AetherDynamicRange: String, Sendable {
    case sdr, hdr10, hdr10Plus, dolbyVision, hlg
}

public struct AetherVideoFormat: Equatable, Sendable {
    public let range: AetherDynamicRange
    public let dolbyVisionProfile: Int?
    public let width: Int
    public let height: Int
}

/// AetherEngine behind plain types. One instance per playback surface, driven from the main actor.
@MainActor
public final class AetherPlayback {
    /// How long the engine cuts a segment, the unit it counts its buffer in.
    private static let segmentSeconds = 4.0

    private let engine: AetherEngine
    public let view: UIView
    private var subscriptions = Set<AnyCancellable>()
    private var loadTask: Task<Void, Never>?
    /// The rebuild of a session the engine released in the background (`AetherResume`).
    private var restoreTask: Task<Void, Never>?
    /// Whether that rebuild ends in play: a pause during it takes the press back.
    private var playWhenRestored = false
    private var hasStarted = false
    private var requestedRate: Double = 1

    // Callbacks, all on the main actor.
    public var onTimeChange: ((_ position: Double, _ duration: Double, _ buffered: Double) -> Void)?
    public var onPlayingChange: ((Bool) -> Void)?
    public var onBufferingChange: ((Bool) -> Void)?
    /// The load returned: the session plays (or waits paused) and accepts seeks.
    public var onReady: (() -> Void)?
    public var onTracksChange: (() -> Void)?
    public var onEnded: (() -> Void)?
    public var onFailure: ((AetherFailure) -> Void)?
    public var onDynamicRange: ((AetherDynamicRange, Double) -> Void)?
    /// What is on screen: the output range, the Dolby Vision profile and the source size, again on
    /// every change of any of them.
    public var onVideoFormat: ((AetherVideoFormat) -> Void)?
    public var onCues: (([AetherCue]) -> Void)?

    public init() throws {
        engine = try AetherEngine()
        let surface = AetherPlayerView(frame: .zero)
        engine.bind(view: surface)
        view = surface
        engine.logTag = "streamyfin"
        observe()
    }

    /// The engine's version, for logs and failure reports.
    public static var version: String { AetherEngine.version }

    // MARK: Loading

    public func load(
        url: URL,
        headers: [String: String],
        startPosition: Double?,
        autoplay: Bool,
        audioStreamIndex: Int?,
        subtitleStreamIndex: Int?,
        externalSubtitles: [URL],
        isLive: Bool,
        bufferSeconds: Int?
    ) {
        loadTask?.cancel()
        cancelRestore()
        hasStarted = false
        var options = LoadOptions()
        options.httpHeaders = headers
        options.autoplay = autoplay
        options.isLive = isLive
        // A channel is paced by its own edge, with nothing further ahead to read.
        if let bufferSeconds, !isLive {
            options.forwardBufferSegments = Int((Double(bufferSeconds) / Self.segmentSeconds).rounded(.up))
        }
        // AVKit draws these in picture in picture, on AirPlay and on an external display, where
        // the host's overlay cannot follow.
        options.prepareNativeSubtitles = true
        options.recognizesBitmapSubtitleText = true
        options.externalSubtitles = externalSubtitles.map {
            ExternalSubtitleTrack(url: $0, httpHeaders: headers)
        }
        options.initialSubtitleTrackID = subtitleStreamIndex
        let task = Task { @MainActor [weak self] in
            guard let self else { return }
            do {
                try await self.engine.load(
                    url: url,
                    startPosition: startPosition,
                    options: options,
                    audioSourceStreamIndex: audioStreamIndex.map { Int32($0) }
                )
                guard !Task.isCancelled else { return }
                self.hasStarted = true
                self.onReady?()
                self.onTracksChange?()
            } catch is CancellationError {
                // A newer load or a stop superseded this one: not a failure (api.md, "How a load ends").
            } catch {
                guard !Task.isCancelled else { return }
                self.reportFailure(fallbackMessage: String(describing: error))
            }
        }
        loadTask = task
    }

    public func stop(final: Bool) {
        loadTask?.cancel()
        loadTask = nil
        cancelRestore()
        engine.stop(resetDisplayCriteria: final, finalTeardown: final)
    }

    // MARK: Transport

    public func play() {
        switch AetherResume.onPlay(
            needsRestore: engine.needsForegroundVideoRestore,
            restoring: restoreTask != nil
        ) {
        case .play:
            engine.play()
        case .playWhenRestored:
            playWhenRestored = true
        case .restoreThenPlay:
            playWhenRestored = true
            restoreTask = Task { @MainActor [weak self] in
                guard let self else { return }
                do {
                    try await self.engine.reloadAtCurrentPosition()
                    guard !Task.isCancelled else { return }
                    self.restoreTask = nil
                    // The rebuild replays the first load's autoplay, so it settles the
                    // transport the host asked for since, either way.
                    if self.playWhenRestored { self.engine.play() } else { self.engine.pause() }
                    self.onTracksChange?()
                } catch is CancellationError {
                    // A load or a stop superseded the rebuild.
                } catch {
                    guard !Task.isCancelled else { return }
                    self.restoreTask = nil
                    self.reportFailure(fallbackMessage: String(describing: error))
                }
            }
        }
    }

    public func pause() {
        playWhenRestored = false
        engine.pause()
    }

    private func cancelRestore() {
        restoreTask?.cancel()
        restoreTask = nil
        playWhenRestored = false
    }

    public func seek(to seconds: Double, exact: Bool) {
        Task { @MainActor [weak self] in
            await self?.engine.seek(to: seconds, exact: exact)
        }
    }

    public func setRate(_ rate: Double) {
        requestedRate = rate
        engine.setRate(Float(rate))
    }
    /// The engine publishes no rate; it holds the last one set across pauses and rebuilds.
    public var rate: Double { requestedRate }
    public var isPaused: Bool { engine.state != .playing }
    public var currentTime: Double { engine.currentTime }
    public var duration: Double { engine.duration }
    public var canSeek: Bool { engine.canSeek }
    public func setMuted(_ muted: Bool) { engine.volume = muted ? 0 : 1 }
    public func setAudioDelay(_ seconds: Double) { engine.setAudioDelay(seconds) }
    public func setSubtitleDelay(_ seconds: Double) { engine.setSoftwareSubtitleDelay(seconds) }

    // MARK: Tracks

    public var audioTracks: [AetherTrack] { engine.audioTracks.map { Self.track($0) } }
    public var subtitleTracks: [AetherTrack] { engine.subtitleTracks.map { Self.track($0) } }
    public var activeAudioStreamIndex: Int? { engine.activeAudioTrackIndex }
    public var activeSubtitleStreamIndex: Int? { engine.activeSubtitleTrackIndex }

    public func selectAudio(streamIndex: Int) { engine.selectAudioTrack(index: streamIndex) }
    public func selectSubtitle(streamIndex: Int) { engine.selectSubtitleTrack(index: streamIndex) }
    public func clearSubtitle() { engine.clearSubtitle() }

    /// Lists and, when `select`, shows a sidecar subtitle file; answers its stream index.
    @discardableResult
    public func addExternalSubtitle(url: URL, headers: [String: String], select: Bool) -> Int {
        let info = engine.addExternalSubtitleTrack(ExternalSubtitleTrack(url: url, httpHeaders: headers))
        if select { engine.selectSubtitleTrack(index: info.id) }
        return info.id
    }

    // MARK: Picture

    /// The AVPlayer layer on the native route, nil on the software route.
    public var playerLayer: AVPlayerLayer? { engine.nativePlayerLayer }
    public var videoSize: CGSize {
        CGSize(width: Int(engine.sourceVideoWidth), height: Int(engine.sourceVideoHeight))
    }
    public func setZoomedToFill(_ zoomed: Bool) {
        engine.videoGravity = zoomed ? .resizeAspectFill : .resizeAspect
    }
    public var pictureInPictureActive: Bool {
        get { engine.pictureInPictureActive }
        set { engine.pictureInPictureActive = newValue }
    }
    /// Hands subtitle drawing to AVKit while the picture is in picture in picture or on AirPlay.
    public func setSystemDrawsSubtitles(_ on: Bool) { engine.setNativeSubtitleRendering(on) }
    public func setAirPlayReceiverShowsVideo(_ shows: Bool) { engine.setAirPlayReceiverShowsVideo(shows) }
    public var airPlayPictureStaysLocal: Bool { engine.airPlayPictureStaysLocal }

    /// What the technical overlay shows.
    public var technicalInfo: [String: Any] {
        var info: [String: Any] = [
            "engine": "AetherEngine \(AetherEngine.version)",
            "route": engine.videoRoute.rawValue,
            "backend": engine.playbackBackend.rawValue,
            "videoFormat": Self.rangeName(engine.videoFormat),
            "sourceVideoFormat": Self.rangeName(engine.sourceVideoFormat),
        ]
        if let codec = engine.sourceVideoCodecName { info["videoCodec"] = codec }
        if let container = engine.sourceContainerFormat { info["container"] = container }
        if let profile = engine.sourceDVProfile { info["dvProfile"] = profile }
        if let decoder = engine.activeVideoDecoder { info["videoDecoder"] = decoder }
        if let decoder = engine.activeAudioDecoder { info["audioDecoder"] = decoder }
        if let fps = engine.sourceVideoFrameRate { info["fps"] = fps }
        if engine.sourceVideoBitrate > 0 { info["videoBitrate"] = engine.sourceVideoBitrate }
        info["width"] = Int(engine.sourceVideoWidth)
        info["height"] = Int(engine.sourceVideoHeight)
        return info
    }

    // MARK: Observation

    private func observe() {
        engine.clock.$currentTime
            .sink { [weak self] time in
                guard let self else { return }
                self.onTimeChange?(time, self.engine.duration, self.engine.bufferedPosition)
            }
            .store(in: &subscriptions)

        engine.$state
            .removeDuplicates()
            .sink { [weak self] state in
                guard let self else { return }
                switch state {
                case .playing: self.onPlayingChange?(true)
                case .paused: self.onPlayingChange?(false)
                case .ended: self.onEnded?()
                case .error:
                    // The load's own catch reports a failure during startup; the state reports one after.
                    if self.hasStarted { self.reportFailure(fallbackMessage: nil) }
                default: break
                }
            }
            .store(in: &subscriptions)

        engine.$isBuffering
            .removeDuplicates()
            .sink { [weak self] in self?.onBufferingChange?($0) }
            .store(in: &subscriptions)

        engine.$audioTracks.combineLatest(engine.$subtitleTracks)
            .dropFirst()
            .sink { [weak self] _ in self?.onTracksChange?() }
            .store(in: &subscriptions)

        engine.$videoFormat
            .removeDuplicates()
            .sink { [weak self] format in
                guard let self else { return }
                self.onDynamicRange?(Self.range(format), self.engine.sourceVideoFrameRate ?? 0)
            }
            .store(in: &subscriptions)

        engine.$videoFormat
            .combineLatest(engine.$sourceDVProfile, engine.$sourceVideoWidth, engine.$sourceVideoHeight)
            .map { format, profile, width, height in
                AetherVideoFormat(
                    range: Self.range(format),
                    dolbyVisionProfile: format == .dolbyVision ? profile : nil,
                    width: Int(width),
                    height: Int(height)
                )
            }
            .removeDuplicates()
            .sink { [weak self] format in self?.onVideoFormat?(format) }
            .store(in: &subscriptions)

        engine.$subtitleCues
            .sink { [weak self] cues in
                self?.onCues?(cues.map(Self.cue))
            }
            .store(in: &subscriptions)
    }

    private func reportFailure(fallbackMessage: String?) {
        let info = engine.errorInfo
        onFailure?(AetherFailure(
            kind: info?.kind.rawValue ?? "unknown",
            message: info?.message ?? fallbackMessage ?? "Unknown failure",
            underlyingDomain: info?.underlyingDomain,
            underlyingCode: info?.underlyingCode,
            ffmpegErrorCode: info?.ffmpegErrorCode,
            route: engine.videoRoute.rawValue,
            videoCodec: engine.sourceVideoCodecName,
            container: engine.sourceContainerFormat,
            dolbyVisionProfile: engine.sourceDVProfile,
            videoFormat: Self.rangeName(engine.sourceVideoFormat),
            beforeFirstFrame: !hasStarted
        ))
    }

    // MARK: Mapping

    private static func track(_ info: TrackInfo) -> AetherTrack {
        AetherTrack(
            streamIndex: info.id,
            name: info.name,
            codec: info.codec,
            language: info.language,
            channels: info.channels,
            isDefault: info.isDefault,
            isForced: info.isForced,
            isAtmos: info.isAtmos,
            isExternal: info.id >= AetherEngine.externalSubtitleTrackIDBase
        )
    }

    private static func cue(_ cue: SubtitleCue) -> AetherCue {
        let content: AetherCue.Content
        switch cue.body {
        case .text(let text):
            content = .text(text)
        case .richText(let runs):
            content = .text(runs.map(\.text).joined())
        case .image(let image):
            content = .image(image.cgImage, position: image.position)
        }
        return AetherCue(id: cue.id, start: cue.startTime, end: cue.endTime, content: content)
    }

    private static func range(_ format: VideoFormat) -> AetherDynamicRange {
        switch format {
        case .sdr: return .sdr
        case .hdr10: return .hdr10
        case .hdr10Plus: return .hdr10Plus
        case .dolbyVision: return .dolbyVision
        case .hlg: return .hlg
        }
    }

    private static func rangeName(_ format: VideoFormat) -> String { range(format).rawValue }
}

