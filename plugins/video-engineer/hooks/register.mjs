// Exports the sound library folder from the plugin settings to the session; scripts read only the environment.

export function register(on, options) {
  on('session.start', async ($, e, next) => {
    if (options.sfx_library) {
      // The engine resolves { deny } when it holds the write; another plugin's env.set hook rejects instead
      const result = await $.env.set('VIDEO_ENGINEER_SFX_LIBRARY', options.sfx_library).catch(err => ({ deny: String(err?.message ?? err) }));
      if (result.deny) $.ui.toast(`video-engineer: the sound library folder is not set (${result.deny})`);
    }
    return next(e);
  });
}
