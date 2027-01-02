// The last touches on a 3D picture, for devices that can afford them: glow round bright things, a soft background in close-ups, and water that mirrors what stands round it.
(() => {
  const G = globalThis.G, FULL = `#version 300 es
    precision highp float; layout(location=0) in vec2 at; out vec2 U; void main(){ U = at * .5 + .5; gl_Position = vec4(at, 0., 1.); }`, F = `#version 300 es
    precision highp float; precision highp sampler2D; in vec2 U; out vec4 o;`;
  /** small: for phones, with fewer looks round each spot. */
  const finishShaders = (small) => ({
    down: { v: FULL, f: `${F} uniform sampler2D pic; uniform vec2 px; uniform float cut; void main(){ vec3 c = vec3(0.); for (int i = 0; i < 4; i++) c += texture(pic, U + (vec2(i & 1, i >> 1) * 2. - 1.) * px).rgb; c *= .25; float l = min(c.r, min(c.g, c.b)) * .5 + max(c.r, max(c.g, c.b)) * .5; o = vec4(c * (cut > 0. ? smoothstep(cut, 1., l) : 1.), 1.); }` },
    up: { v: FULL, f: `${F} uniform sampler2D pic; uniform vec2 px; uniform float gain; void main(){ vec3 c = texture(pic, U).rgb * 2.; for (int i = 0; i < 8; i++) { float a = float(i) * .7854; c += texture(pic, U + vec2(cos(a), sin(a)) * px * 1.6).rgb; } o = vec4(c * .1 * gain, 1.); }` },
    copy: { v: FULL, f: `${F} uniform sampler2D pic; void main(){ o = vec4(texture(pic, U).rgb, 1.); }` },
    // How far off each spot is decides how soft it gets. What's sharp never smears over what's soft
    finish: { v: FULL, f: `${F} uniform sampler2D pic, deep, halo; uniform vec2 px, range; uniform float focus, blur, shine, past; // past: when above 0, only what lies further off than this goes soft
      float away(vec2 u){ float z = texture(deep, u).r * 2. - 1.; return 2. * range.x * range.y / (range.y + range.x - z * (range.y - range.x)); }
      float soft(float d){ if (past > 0.) return smoothstep(past, past * 2.6, d) * blur; return clamp(abs(1. / focus - 1. / d) * focus * (d < focus ? 1.2 : 1.) - .12, 0., .88) / .88 * blur; }
      void main(){ vec3 c = texture(pic, U).rgb;
        if (blur > 0. && (past <= 0. || soft(away(U)) > .3)) { float d = min(away(U), min(min(away(U + vec2(px.x, 0.) * 1.3), away(U - vec2(px.x, 0.) * 1.3)), min(away(U + vec2(0., px.y) * 1.3), away(U - vec2(0., px.y) * 1.3)))), r = soft(d), w = 1., n = past > 0. ? 8. : ${small ? '14.' : '28.'}, j = fract(52.98 * fract(dot(gl_FragCoord.xy, vec2(.0671, .00584)))) * 6.28; vec3 s = c * c;
          if (past <= 0. || r > .3) for (int i = 0; i < int(n); i++) { float q = sqrt((float(i) + .5) / n) * blur, a = float(i) * 2.39996 + j; vec2 u = U + vec2(cos(a), sin(a)) * q * px; float e = away(u), ok = smoothstep(q - 1.2, q + .2, e > d ? min(soft(e), r) : soft(e)); vec3 t = texture(pic, u).rgb; t *= t; ok *= 1. + dot(t, vec3(.4)); s += t * ok; w += ok; } c = sqrt(s / w); }
        vec3 g = texture(halo, U).rgb * shine; o = vec4(1. - (1. - c) * (1. - min(g, 1.)), 1.); }` },
  });
  /** Somewhere to draw the picture before it's shown, and the mirror. gl: the graphics card, look: from look.js. */
  function finish(gl, { use, tex, full, small }) {
    let R = null, M = null; const many = Math.min(4, gl.getInternalformatParameter(gl.RENDERBUFFER, gl.RGBA8, gl.SAMPLES)[0] || 0);
    const frame = (pic, deep, kind = gl.DEPTH_STENCIL_ATTACHMENT) => { const f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, pic, 0); if (deep) gl.framebufferTexture2D(gl.FRAMEBUFFER, kind, gl.TEXTURE_2D, deep, 0); return f; };
    const colour = (w, h) => tex(w, h, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, null), drop = (q) => { if (!q) return; q.tex.forEach((t) => gl.deleteTexture(t)); q.fb.forEach((f) => gl.deleteFramebuffer(f)); (q.rb || []).forEach((r) => gl.deleteRenderbuffer(r)); };
    function room(w, h) {
      if (R?.w === w && R.h === h) return; drop(R); const pic = colour(w, h), deep = tex(w, h, gl.DEPTH24_STENCIL8, gl.DEPTH_STENCIL, gl.UNSIGNED_INT_24_8, null, { near: true }), out = frame(pic, deep), ms = gl.createFramebuffer(), rb = []; gl.bindFramebuffer(gl.FRAMEBUFFER, ms);
      for (const [f, at] of [[gl.RGBA8, gl.COLOR_ATTACHMENT0], [gl.DEPTH24_STENCIL8, gl.DEPTH_STENCIL_ATTACHMENT]]) { const r = gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER, r); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, many, f, w, h); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, at, gl.RENDERBUFFER, r); rb.push(r); }
      const halo = []; let a = w >> 1, b = h >> 1; for (let i = 0; i < (small ? 4 : 5); i++) { a = Math.max(2, a >> 1); b = Math.max(2, b >> 1); const t = colour(a, b); halo.push({ t, f: frame(t), w: a, h: b }); }
      const sound = [out, ms].every((f) => { gl.bindFramebuffer(gl.FRAMEBUFFER, f); return gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE; }); R = { w, h, pic, deep, out, ms, halo, tex: [pic, deep, ...halo.map((q) => q.t)], fb: [out, ms, ...halo.map((q) => q.f)], rb, sound };
    }
    /** Smooths the edges and lets go of everything that was only needed for drawing. deep: how far off each spot is has to be kept. */
    const settle = (deep) => { if (!R.sound) return; gl.bindFramebuffer(gl.READ_FRAMEBUFFER, R.ms); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, R.out); gl.blitFramebuffer(0, 0, R.w, R.h, 0, 0, R.w, R.h, gl.COLOR_BUFFER_BIT | (deep ? gl.DEPTH_BUFFER_BIT : 0), gl.NEAREST); gl.invalidateFramebuffer(gl.READ_FRAMEBUFFER, [gl.COLOR_ATTACHMENT0, gl.DEPTH_STENCIL_ATTACHMENT]); };
    return {
      /** From here the picture goes to a canvas of our own, with smooth edges unless this device can't. */
      begin(w, h) { room(w, h); gl.bindFramebuffer(gl.FRAMEBUFFER, R.sound ? R.ms : R.out); },
      /** Shows it as it is. */
      show() { settle(); gl.disable(gl.DEPTH_TEST); gl.disable(gl.BLEND); gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, R.w, R.h); use('copy', { pic: R.pic }); full(); gl.bindVertexArray(null); gl.enable(gl.DEPTH_TEST); },
      /** Shows it. focus: how far off things are sharp, blur: how soft the rest gets, in dots, 0 for none. past: blur only what's further off than this. range: nearest and furthest things drawn. */
      end({ focus = 1, blur = 0, past = 0, range, shine = 0.5 }) {
        settle(blur); gl.disable(gl.DEPTH_TEST); gl.disable(gl.BLEND);
        let from = R.pic, w = R.w / 2, h = R.h / 2; R.halo.forEach((q, i) => { gl.bindFramebuffer(gl.FRAMEBUFFER, q.f); gl.viewport(0, 0, q.w, q.h); use('down', { pic: from, px: [1 / w / 2, 1 / h / 2], cut: i ? 0 : 0.86 }); full(); from = q.t; w = q.w; h = q.h; });
        gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); for (let i = R.halo.length - 1; i > 0; i--) { const a = R.halo[i], b = R.halo[i - 1]; gl.bindFramebuffer(gl.FRAMEBUFFER, b.f); gl.viewport(0, 0, b.w, b.h); use('up', { pic: a.t, px: [1 / a.w, 1 / a.h], gain: 0.8 }); full(); } gl.disable(gl.BLEND);
        gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, R.w, R.h); use('finish', { pic: R.pic, deep: R.deep, halo: R.halo[0].t, px: [1 / R.w, 1 / R.h], focus, blur, past, range, shine }); full(); gl.bindVertexArray(null); gl.enable(gl.DEPTH_TEST);
      },
      /** Draws the world upside down into a picture, for the water to show. Returns it. */
      mirror(w, h, draw) { const k = small ? 0.4 : 0.5, a = Math.max(2, Math.round(w * k)), b = Math.max(2, Math.round(h * k)); if (M?.w !== a || M.h !== b) { drop(M); const pic = colour(a, b), deep = tex(a, b, gl.DEPTH_COMPONENT24, gl.DEPTH_COMPONENT, gl.UNSIGNED_INT, null, { near: true }); M = { w: a, h: b, pic, tex: [pic, deep], fb: [frame(pic, deep, gl.DEPTH_ATTACHMENT)] }; } gl.bindFramebuffer(gl.FRAMEBUFFER, M.fb[0]); gl.viewport(0, 0, a, b); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); draw(); gl.bindFramebuffer(gl.FRAMEBUFFER, null); return M.pic; },
    };
  }
  /** A camera that sees the world upside down in water at this height, and nothing that lies under it. m: the usual camera. */
  function mirrored(m, level) {
    const o = new Float32Array(16); for (let r = 0; r < 4; r++) { o[r] = m[r]; o[4 + r] = -m[4 + r]; o[8 + r] = m[8 + r]; o[12 + r] = m[12 + r] + 2 * level * m[4 + r]; }
    const lift = 1.5, plane = [0, lift, 0, -(level + 0.012) * lift]; for (let c = 0; c < 4; c++) o[c * 4 + 2] = plane[c] - o[c * 4 + 3]; return o; // the surface itself is left out, or it would hide everything
  }
  /** Which pond to mirror from here: the one that fills most of the view. ponds: [{ level, at: [[x, y]…] }]. Null when none is worth it. */
  function pondIn(ponds, eye, f, wide) {
    const l = Math.hypot(f[0], f[2]) || 1, a = f[0] / l, b = f[2] / l; let best = null, most = 0.02; for (const p of ponds) { if (eye[1] < p.level + 0.02) continue; let n = 0; for (const [x, y] of p.at) { const u = x - eye[0], v = y - eye[2], d = u * a + v * b; if (d > -0.5 && d < 26 && Math.abs(u * b - v * a) < (d + 0.5) * wide + 0.7) n += 1 / (1 + d * d); } if (n > most) { most = n; best = p; } } return best;
  }
  Object.assign(G, { finishShaders, finish, mirrored, pondIn });
})();
