package expo.modules.mpvplayer

import java.util.concurrent.Executor
import java.util.concurrent.atomic.AtomicInteger

/**
 * Runs the player's transport commands (pause, play, seek, speed, mute) off
 * the caller's thread.
 *
 * Every mpv property write and command waits for the player core, which can be
 * busy for seconds (a 10-bit HEVC stream on a weak Android TV, a stream being
 * opened). A remote key handled on the UI thread then held it until Android
 * killed the app for not responding (upstream #2412). The commands run on
 * [worker], one at a time and in the order they were asked for.
 *
 * A seek belongs to the file it was asked on: [endForNextFile] drops the ones
 * still queued, and waits for one being written, so none lands on the next
 * file. Pause, speed and mute belong to the player and are kept: the renderer
 * does not set them again for the next file.
 */
internal class MpvTransportQueue(
    private val worker: Executor,
    private val warn: (String) -> Unit,
) {
    // Which file a queued seek was asked for; endForNextFile moves it on.
    private val epoch = AtomicInteger(0)
    // Held by a file-bound command from its last look at the epoch until it
    // has returned, and by endForNextFile while it moves the epoch on.
    private val lock = Any()

    /** Queues a command that holds for the player, whatever file it plays. */
    fun submit(command: () -> Unit) {
        worker.execute { run(command) }
    }

    /** Queues a command for the file playing now, dropped if it is replaced first. */
    fun submitForFile(command: () -> Unit) {
        val askedOn = epoch.get()
        worker.execute {
            synchronized(lock) {
                if (epoch.get() == askedOn) run(command)
            }
        }
    }

    /** The file is being replaced: seeks still queued for it are dropped. */
    fun endForNextFile() {
        synchronized(lock) { epoch.incrementAndGet() }
    }

    private fun run(command: () -> Unit) {
        try {
            command()
        } catch (e: Exception) {
            warn("Transport command failed: ${e.message}")
        }
    }
}
