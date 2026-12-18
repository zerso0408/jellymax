`aether-engine-lives-in-its-own-dylib` | MPVKit is a static archive that exports FFmpeg n8 and libdovi under their plain names; AetherEngine linked into the app binds its av_* and dovi_* calls to those and crashes. It lives in the dynamic `StreamyfinAether` package (`modules/mpv-player/aether-host`), built with library evolution, linked and embedded by `plugins/withAetherEngine.ts`

AetherEngine's FFmpegBuild ships FFmpeg n9 as frameworks with prefixed names
(`AetherLibavcodec` …), but the C symbols inside keep their plain names
(`_avcodec_send_packet`). MPVKit, which mpv-player links statically, exports the
same symbols from FFmpeg n8. Linked into one image, the static copies win and
AetherEngine calls an FFmpeg of another major with its own struct layouts.

The fix is the one AetherEngine's own docs give for "a second player beside the
engine": a dynamic framework of our own. Inside `StreamyfinAether.framework` the
av_* calls bind, at its own link, to the Aether frameworks; check with
`nm -m` on the built framework (`_avformat_open_input` from AetherLibavformat).

Three things that each cost a build to find:
- `internal import AetherEngine` alone still leaks the FFmpeg clang modules into
  the pod's dependency scan ("Unable to resolve module dependency:
  AetherLibavcodec … Dovi"); the package also needs `-enable-library-evolution`.
- `spm_dependency` in the podspec adds the package to the Pods project, but a
  static pod does not link a dynamic product: the app target must link it
  (otherwise undefined `StreamyfinAether.*` symbols at link time).
- Linked is not embedded: without the "Embed Aether Frameworks" copy phase the
  app dies in dyld at launch on `@rpath/StreamyfinAether.framework`.

Both FFmpeg versions were confirmed side by side at runtime on 2026-12-18
(`n8.1` from MPVKit, `n9.1` from AetherEngine) on the iOS simulator.
