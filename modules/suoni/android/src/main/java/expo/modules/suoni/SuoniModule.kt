package expo.modules.suoni

import android.content.Context
import android.media.AudioAttributes
import android.media.AudioManager
import android.media.SoundPool
import android.net.Uri
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import java.util.concurrent.ConcurrentHashMap

// Gli effetti sonori del gioco su Android, con SoundPool: i suoni stanno già pronti in memoria e partono subito.
// expo-audio apre per ogni suono un lettore completo, con la sua sessione multimediale di sistema: a ogni "pop" il telefono
// (Bluetooth compreso) rileggeva l'elenco di tutte le sessioni. Resta usato per la musica.
class SuoniModule : Module() {
  private val ids = ConcurrentHashMap<String, Int>()
  private val pool: SoundPool by lazy {
    SoundPool.Builder()
      .setMaxStreams(MAX_STREAMS)
      .setAudioAttributes(
        AudioAttributes.Builder()
          .setUsage(AudioAttributes.USAGE_GAME)
          .setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION)
          .build()
      )
      .build()
  }
  private val audio: AudioManager? by lazy {
    appContext.reactContext?.getSystemService(Context.AUDIO_SERVICE) as? AudioManager
  }

  override fun definition() = ModuleDefinition {
    Name("Suoni")

    // Tutto in un thread a parte (AsyncFunction): il gioco chiede il suono e va avanti senza aspettare.
    // `uri`: file già sul telefono (file://...). Il caricamento finisce da solo, in un attimo.
    AsyncFunction("load") { name: String, uri: String ->
      Uri.parse(uri).path?.let { ids[name] = pool.load(it, 1) }
      Unit
    }

    // Come la musica, gli effetti tacciono quando il telefono è in silenzioso o in vibrazione.
    AsyncFunction("play") { name: String ->
      val id = ids[name]
      if (id != null && audio?.ringerMode == AudioManager.RINGER_MODE_NORMAL) {
        pool.play(id, 1f, 1f, 1, 0, 1f)
      }
      Unit
    }

    OnDestroy {
      ids.clear()
      pool.release()
    }
  }

  private companion object {
    const val MAX_STREAMS = 6
  }
}
