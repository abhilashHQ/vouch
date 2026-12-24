// A scripted copy of the app for the landing page. Nothing here talks to a server.
(() => {
  // Lucide icons (ISC)
  const ICONS = {
    'file-plus-corner':
      '<path d="M11.35 22H6a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h8a2.4 2.4 0 0 1 1.706.706l3.588 3.588A2.4 2.4 0 0 1 20 8v5.35"/><path d="M14 2v5a1 1 0 0 0 1 1h5"/><path d="M14 19h6"/><path d="M17 16v6"/>',
    package:
      '<path d="M11 21.73a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73z"/><path d="M12 22V12"/><polyline points="3.29 7 12 12 20.71 7"/><path d="m7.5 4.27 9 5.15"/>',
    'folder-search':
      '<path d="M10.7 20H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h3.9a2 2 0 0 1 1.69.9l.81 1.2a2 2 0 0 0 1.67.9H20a2 2 0 0 1 2 2v4.1"/><path d="m21 21-1.9-1.9"/><circle cx="17" cy="17" r="3"/>',
    clock: '<circle cx="12" cy="12" r="10"/><path d="M12 6v6l4 2"/>',
    'shield-alert':
      '<path d="M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z"/><path d="M12 8v4"/><path d="M12 16h.01"/>',
    square: '<rect width="18" height="18" x="3" y="3" rx="2"/>',
    moon: '<path d="M20.985 12.486a9 9 0 1 1-9.473-9.472c.405-.022.617.46.402.803a6 6 0 0 0 8.268 8.268c.344-.215.825-.004.803.401"/>',
    'clipboard-list':
      '<rect width="8" height="4" x="8" y="2" rx="1" ry="1"/><path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2"/><path d="M12 11h4"/><path d="M12 16h4"/><path d="M8 11h.01"/><path d="M8 16h.01"/>',
    zap: '<path d="M15.914 4a1.5 1.5 0 00-2.474-1.561l-9 9A1.5 1.5 0 005.5 14h4.002a.5.5 0 01.471.666L8.086 20a1.5 1.5 0 002.475 1.56l9-9A1.5 1.5 0 0018.5 10h-3.997a.5.5 0 01-.472-.667z"/>',
    'file-pen':
      '<path d="M12.659 22H18a2 2 0 0 0 2-2V8a2.4 2.4 0 0 0-.706-1.706l-3.588-3.588A2.4 2.4 0 0 0 14 2H6a2 2 0 0 0-2 2v9.34"/><path d="M14 2v5a1 1 0 0 0 1 1h5"/><path d="M10.378 12.622a1 1 0 0 1 3 3.003L8.36 20.637a2 2 0 0 1-.854.506l-2.867.837a.5.5 0 0 1-.62-.62l.836-2.869a2 2 0 0 1 .506-.853z"/>',
    hand: '<path d="M18 11V6a2 2 0 0 0-2-2a2 2 0 0 0-2 2"/><path d="M14 10V4a2 2 0 0 0-2-2a2 2 0 0 0-2 2v2"/><path d="M10 10.5V6a2 2 0 0 0-2-2a2 2 0 0 0-2 2v8"/><path d="M18 8a2 2 0 1 1 4 0v6a8 8 0 0 1-8 8h-2c-2.8 0-4.5-.86-5.99-2.34l-3.6-3.6a2 2 0 0 1 2.83-2.82L7 15"/>',
    database:
      '<ellipse cx="12" cy="5" rx="9" ry="3"/><path d="M3 5V19A9 3 0 0 0 21 19V5"/><path d="M3 12A9 3 0 0 0 21 12"/>',
    plus: '<path d="M5 12h14"/><path d="M12 5v14"/>',
    search: '<path d="m21 21-4.34-4.34"/><circle cx="11" cy="11" r="8"/>',
    'git-pull-request':
      '<circle cx="18" cy="18" r="3"/><circle cx="6" cy="6" r="3"/><path d="M13 6h3a2 2 0 0 1 2 2v7"/><line x1="6" x2="6" y1="9" y2="21"/>',
    'git-branch':
      '<path d="M15 6a9 9 0 0 0-9 9V3"/><circle cx="18" cy="6" r="3"/><circle cx="6" cy="18" r="3"/>',
    check: '<path d="M20 6 9 17l-5-5"/>',
    'chevron-right': '<path d="m9 18 6-6-6-6"/>',
    'chevron-down': '<path d="m6 9 6 6 6-6"/>',
    'arrow-up': '<path d="m5 12 7-7 7 7"/><path d="M12 19V5"/>',
    'file-diff':
      '<path d="M6 22a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h8a2.4 2.4 0 0 1 1.704.706l3.588 3.588A2.4 2.4 0 0 1 20 8v12a2 2 0 0 1-2 2z"/><path d="M9 10h6"/><path d="M12 13V7"/><path d="M9 17h6"/>',
    'file-code':
      '<path d="M6 22a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h8a2.4 2.4 0 0 1 1.704.706l3.588 3.588A2.4 2.4 0 0 1 20 8v12a2 2 0 0 1-2 2z"/><path d="M14 2v5a1 1 0 0 0 1 1h5"/><path d="M10 12.5 8 15l2 2.5"/><path d="m14 12.5 2 2.5-2 2.5"/>',
    terminal: '<path d="M12 19h8"/><path d="m4 17 6-6-6-6"/>',
    'loader-circle': '<path d="M21 12a9 9 0 1 1-6.219-8.56"/>',
    'circle-dot': '<circle cx="12" cy="12" r="1"/><circle cx="12" cy="12" r="10"/>',
    settings:
      '<path d="M9.671 4.136a2.34 2.34 0 0 1 4.659 0 2.34 2.34 0 0 0 3.319 1.915 2.34 2.34 0 0 1 2.33 4.033 2.34 2.34 0 0 0 0 3.831 2.34 2.34 0 0 1-2.33 4.033 2.34 2.34 0 0 0-3.319 1.915 2.34 2.34 0 0 1-4.659 0 2.34 2.34 0 0 0-3.32-1.915 2.34 2.34 0 0 1-2.33-4.033 2.34 2.34 0 0 0 0-3.831A2.34 2.34 0 0 1 6.35 6.051a2.34 2.34 0 0 0 3.319-1.915"/><circle cx="12" cy="12" r="3"/>',
    'shield-check':
      '<path d="M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z"/><path d="m9 12 2 2 4-4"/>',
    x: '<path d="M18 6 6 18"/><path d="m6 6 12 12"/>',
    'message-square':
      '<path d="M22 17a2 2 0 0 1-2 2H6.828a2 2 0 0 0-1.414.586l-2.202 2.202A.71.71 0 0 1 2 21.286V5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2z"/>',
    'git-commit-horizontal':
      '<circle cx="12" cy="12" r="3"/><line x1="3" x2="9" y1="12" y2="12"/><line x1="15" x2="21" y1="12" y2="12"/>',
    'folder-git-2':
      '<path d="M18 19a5 5 0 0 1-5-5v8"/><path d="M9 20H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h3.9a2 2 0 0 1 1.69.9l.81 1.2a2 2 0 0 0 1.67.9H20a2 2 0 0 1 2 2v5"/><circle cx="13" cy="12" r="2"/><circle cx="20" cy="19" r="2"/>',
    circle: '<circle cx="12" cy="12" r="10"/>',
    'circle-check': '<circle cx="12" cy="12" r="10"/><path d="m16 9-5.5 5.5L8 12"/>',
    pencil:
      '<path d="M21.174 6.812a1 1 0 0 0-3.986-3.987L3.842 16.174a2 2 0 0 0-.5.83l-1.321 4.352a.5.5 0 0 0 .623.622l4.353-1.32a2 2 0 0 0 .83-.497z"/><path d="m15 5 4 4"/>',
    lock: '<rect width="18" height="11" x="3" y="11" rx="2" ry="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/>',
    eye: '<path d="M2.062 12.348a1 1 0 0 1 0-.696 10.75 10.75 0 0 1 19.876 0 1 1 0 0 1 0 .696 10.75 10.75 0 0 1-19.876 0"/><circle cx="12" cy="12" r="3"/>',
  };

  // Brand marks from Lobe Icons (MIT). Each mark belongs to its owner.
  const LOGOS = {
    github:
      '<path d="M12 0c6.63 0 12 5.276 12 11.79-.001 5.067-3.29 9.567-8.175 11.187-.6.118-.825-.25-.825-.56 0-.398.015-1.665.015-3.242 0-1.105-.375-1.813-.81-2.181 2.67-.295 5.475-1.297 5.475-5.822 0-1.297-.465-2.344-1.23-3.169.12-.295.54-1.503-.12-3.125 0 0-1.005-.324-3.3 1.209a11.32 11.32 0 00-3-.398c-1.02 0-2.04.133-3 .398-2.295-1.518-3.3-1.209-3.3-1.209-.66 1.622-.24 2.83-.12 3.125-.765.825-1.23 1.887-1.23 3.169 0 4.51 2.79 5.527 5.46 5.822-.345.294-.66.81-.765 1.577-.69.31-2.415.81-3.495-.973-.225-.354-.9-1.223-1.845-1.209-1.005.015-.405.56.015.781.51.28 1.095 1.327 1.23 1.666.24.663 1.02 1.93 4.035 1.385 0 .988.015 1.916.015 2.196 0 .31-.225.664-.825.56C3.303 21.374-.003 16.867 0 11.791 0 5.276 5.37 0 12 0z"></path>',
    openai:
      '<path d="M9.205 8.658v-2.26c0-.19.072-.333.238-.428l4.543-2.616c.619-.357 1.356-.523 2.117-.523 2.854 0 4.662 2.212 4.662 4.566 0 .167 0 .357-.024.547l-4.71-2.759a.797.797 0 00-.856 0l-5.97 3.473zm10.609 8.8V12.06c0-.333-.143-.57-.429-.737l-5.97-3.473 1.95-1.118a.433.433 0 01.476 0l4.543 2.617c1.309.76 2.189 2.378 2.189 3.948 0 1.808-1.07 3.473-2.76 4.163zM7.802 12.703l-1.95-1.142c-.167-.095-.239-.238-.239-.428V5.899c0-2.545 1.95-4.472 4.591-4.472 1 0 1.927.333 2.712.928L8.23 5.067c-.285.166-.428.404-.428.737v6.898zM12 15.128l-2.795-1.57v-3.33L12 8.658l2.795 1.57v3.33L12 15.128zm1.796 7.23c-1 0-1.927-.332-2.712-.927l4.686-2.712c.285-.166.428-.404.428-.737v-6.898l1.974 1.142c.167.095.238.238.238.428v5.233c0 2.545-1.974 4.472-4.614 4.472zm-5.637-5.303l-4.544-2.617c-1.308-.761-2.188-2.378-2.188-3.948A4.482 4.482 0 014.21 6.327v5.423c0 .333.143.571.428.738l5.947 3.449-1.95 1.118a.432.432 0 01-.476 0zm-.262 3.9c-2.688 0-4.662-2.021-4.662-4.519 0-.19.024-.38.047-.57l4.686 2.71c.286.167.571.167.856 0l5.97-3.448v2.26c0 .19-.07.333-.237.428l-4.543 2.616c-.619.357-1.356.523-2.117.523zm5.899 2.83a5.947 5.947 0 005.827-4.756C22.287 18.339 24 15.84 24 13.296c0-1.665-.713-3.282-1.998-4.448.119-.5.19-.999.19-1.498 0-3.401-2.759-5.947-5.946-5.947-.642 0-1.26.095-1.88.31A5.962 5.962 0 0010.205 0a5.947 5.947 0 00-5.827 4.757C1.713 5.447 0 7.945 0 10.49c0 1.666.713 3.283 1.998 4.448-.119.5-.19 1-.19 1.499 0 3.401 2.759 5.946 5.946 5.946.642 0 1.26-.095 1.88-.309a5.96 5.96 0 004.162 1.713z"></path>',
    anthropic:
      '<path d="M13.827 3.52h3.603L24 20h-3.603l-6.57-16.48zm-7.258 0h3.767L16.906 20h-3.674l-1.343-3.461H5.017l-1.344 3.46H0L6.57 3.522zm4.132 9.959L8.453 7.687 6.205 13.48H10.7z"></path>',
    gemini:
      '<path d="M20.616 10.835a14.147 14.147 0 01-4.45-3.001 14.111 14.111 0 01-3.678-6.452.503.503 0 00-.975 0 14.134 14.134 0 01-3.679 6.452 14.155 14.155 0 01-4.45 3.001c-.65.28-1.318.505-2.002.678a.502.502 0 000 .975c.684.172 1.35.397 2.002.677a14.147 14.147 0 014.45 3.001 14.112 14.112 0 013.679 6.453.502.502 0 00.975 0c.172-.685.397-1.351.677-2.003a14.145 14.145 0 013.001-4.45 14.113 14.113 0 016.453-3.678.503.503 0 000-.975 13.245 13.245 0 01-2.003-.678z"></path>',
    geminiColor:
      '<path d="M20.616 10.835a14.147 14.147 0 01-4.45-3.001 14.111 14.111 0 01-3.678-6.452.503.503 0 00-.975 0 14.134 14.134 0 01-3.679 6.452 14.155 14.155 0 01-4.45 3.001c-.65.28-1.318.505-2.002.678a.502.502 0 000 .975c.684.172 1.35.397 2.002.677a14.147 14.147 0 014.45 3.001 14.112 14.112 0 013.679 6.453.502.502 0 00.975 0c.172-.685.397-1.351.677-2.003a14.145 14.145 0 013.001-4.45 14.113 14.113 0 016.453-3.678.503.503 0 000-.975 13.245 13.245 0 01-2.003-.678z" fill="#3186FF"></path><path d="M20.616 10.835a14.147 14.147 0 01-4.45-3.001 14.111 14.111 0 01-3.678-6.452.503.503 0 00-.975 0 14.134 14.134 0 01-3.679 6.452 14.155 14.155 0 01-4.45 3.001c-.65.28-1.318.505-2.002.678a.502.502 0 000 .975c.684.172 1.35.397 2.002.677a14.147 14.147 0 014.45 3.001 14.112 14.112 0 013.679 6.453.502.502 0 00.975 0c.172-.685.397-1.351.677-2.003a14.145 14.145 0 013.001-4.45 14.113 14.113 0 016.453-3.678.503.503 0 000-.975 13.245 13.245 0 01-2.003-.678z" fill="url(#lobe-icons-gemini-0-_R_0_)"></path><path d="M20.616 10.835a14.147 14.147 0 01-4.45-3.001 14.111 14.111 0 01-3.678-6.452.503.503 0 00-.975 0 14.134 14.134 0 01-3.679 6.452 14.155 14.155 0 01-4.45 3.001c-.65.28-1.318.505-2.002.678a.502.502 0 000 .975c.684.172 1.35.397 2.002.677a14.147 14.147 0 014.45 3.001 14.112 14.112 0 013.679 6.453.502.502 0 00.975 0c.172-.685.397-1.351.677-2.003a14.145 14.145 0 013.001-4.45 14.113 14.113 0 016.453-3.678.503.503 0 000-.975 13.245 13.245 0 01-2.003-.678z" fill="url(#lobe-icons-gemini-1-_R_0_)"></path><path d="M20.616 10.835a14.147 14.147 0 01-4.45-3.001 14.111 14.111 0 01-3.678-6.452.503.503 0 00-.975 0 14.134 14.134 0 01-3.679 6.452 14.155 14.155 0 01-4.45 3.001c-.65.28-1.318.505-2.002.678a.502.502 0 000 .975c.684.172 1.35.397 2.002.677a14.147 14.147 0 014.45 3.001 14.112 14.112 0 013.679 6.453.502.502 0 00.975 0c.172-.685.397-1.351.677-2.003a14.145 14.145 0 013.001-4.45 14.113 14.113 0 016.453-3.678.503.503 0 000-.975 13.245 13.245 0 01-2.003-.678z" fill="url(#lobe-icons-gemini-2-_R_0_)"></path><defs><linearGradient gradientUnits="userSpaceOnUse" id="lobe-icons-gemini-0-_R_0_" x1="7" x2="11" y1="15.5" y2="12"><stop stop-color="#08B962"></stop><stop offset="1" stop-color="#08B962" stop-opacity="0"></stop></linearGradient><linearGradient gradientUnits="userSpaceOnUse" id="lobe-icons-gemini-1-_R_0_" x1="8" x2="11.5" y1="5.5" y2="11"><stop stop-color="#F94543"></stop><stop offset="1" stop-color="#F94543" stop-opacity="0"></stop></linearGradient><linearGradient gradientUnits="userSpaceOnUse" id="lobe-icons-gemini-2-_R_0_" x1="3.5" x2="17.5" y1="13.5" y2="12"><stop stop-color="#FABC12"></stop><stop offset=".46" stop-color="#FABC12" stop-opacity="0"></stop></linearGradient></defs>',
    openrouter:
      '<path d="M18.654 3.87a5.087 5.087 0 110 10.174L23.7 19.09c.64.641.187 1.737-.72 1.737H8.48a8.479 8.479 0 010-16.958h10.175zM8.479 7.26a5.087 5.087 0 100 10.176 5.087 5.087 0 000-10.175z"></path>',
    codex:
      '<path clip-rule="evenodd" d="M8.086.457a6.105 6.105 0 013.046-.415c1.333.153 2.521.72 3.564 1.7a.117.117 0 00.107.029c1.408-.346 2.762-.224 4.061.366l.063.03.154.076c1.357.703 2.33 1.77 2.918 3.198.278.679.418 1.388.421 2.126a5.655 5.655 0 01-.18 1.631.167.167 0 00.04.155 5.982 5.982 0 011.578 2.891c.385 1.901-.01 3.615-1.183 5.14l-.182.22a6.063 6.063 0 01-2.934 1.851.162.162 0 00-.108.102c-.255.736-.511 1.364-.987 1.992-1.199 1.582-2.962 2.462-4.948 2.451-1.583-.008-2.986-.587-4.21-1.736a.145.145 0 00-.14-.032c-.518.167-1.04.191-1.604.185a5.924 5.924 0 01-2.595-.622 6.058 6.058 0 01-2.146-1.781c-.203-.269-.404-.522-.551-.821a7.74 7.74 0 01-.495-1.283 6.11 6.11 0 01-.017-3.064.166.166 0 00.008-.074.115.115 0 00-.037-.064 5.958 5.958 0 01-1.38-2.202 5.196 5.196 0 01-.333-1.589 6.915 6.915 0 01.188-2.132c.45-1.484 1.309-2.648 2.577-3.493.282-.188.55-.334.802-.438.286-.12.573-.22.861-.304a.129.129 0 00.087-.087A6.016 6.016 0 015.635 2.31C6.315 1.464 7.132.846 8.086.457zm-.804 7.85a.848.848 0 00-1.473.842l1.694 2.965-1.688 2.848a.849.849 0 001.46.864l1.94-3.272a.849.849 0 00.007-.854l-1.94-3.393zm5.446 6.24a.849.849 0 000 1.695h4.848a.849.849 0 000-1.696h-4.848z"></path>',
  };
  const logo = (n, s = 16) =>
    `<svg class="logo" width="${s}" height="${s}" viewBox="0 0 24 24" fill="currentColor" fill-rule="evenodd" aria-hidden="true">${LOGOS[n]}</svg>`;

  const Q = new URLSearchParams(location.search);
  document.documentElement.dataset.theme = 'light';

  const MARK =
    'M8.6 3h6.8a1.6 1.6 0 0 1 0 3.2h-1.6V8h3.7A3.5 3.5 0 0 1 21 11.5v6a3.5 3.5 0 0 1-3.5 3.5h-11A3.5 3.5 0 0 1 3 17.5v-6A3.5 3.5 0 0 1 6.5 8h3.7V6.2H8.6a1.6 1.6 0 0 1 0-3.2ZM9 12a1 1 0 0 0-1 1v3a1 1 0 0 0 2 0v-3a1 1 0 0 0-1-1ZM15 12a1 1 0 0 0-1 1v3a1 1 0 0 0 2 0v-3a1 1 0 0 0-1-1Z';
  const icon = (n, c = '') =>
    `<svg class="i ${c}" viewBox="0 0 24 24" aria-hidden="true">${ICONS[n]}</svg>`;
  const mark = (s = 20) =>
    `<svg class="mark" width="${s}" height="${s}" viewBox="0 0 24 24" aria-hidden="true"><path fill-rule="evenodd" d="${MARK}"/></svg>`;

  // rows: [sign, code]; from: first line number in the old and new file
  const FILES = [
    {
      path: 'src/invites/create.ts',
      isNew: true,
      from: [0, 1],
      rows: [
        ['+', 'import { randomBytes } from "node:crypto"'],
        ['+', 'import { sha256 } from "../crypto"'],
        ['+', 'import { db } from "../db"'],
        ['+', 'import { sendInvite } from "../email"'],
        ['+', ''],
        ['+', 'const WEEK = 7 * 24 * 60 * 60 * 1000'],
        ['+', ''],
        ['+', 'export async function createInvite(teamId: string, email: string) {'],
        ['+', '  const token = randomBytes(32).toString("base64url")'],
        ['+', '  await db.query('],
        [
          '+',
          '    "insert into team_invites (team_id, email, token_hash, expires_at) values ($1, $2, $3, $4)",',
        ],
        ['+', '    [teamId, email, sha256(token), new Date(Date.now() + WEEK)],'],
        ['+', '  )'],
        ['+', '  await sendInvite(email, token)'],
        ['+', '}'],
      ],
    },
    {
      path: 'src/invites/accept.ts',
      isNew: true,
      from: [0, 1],
      rows: [
        ['+', 'import { sha256 } from "../crypto"'],
        ['+', 'import { db } from "../db"'],
        ['+', ''],
        ['+', '// Claiming and joining share a transaction, so a link works once.'],
        ['+', 'export async function acceptInvite(token: string, userId: string) {'],
        ['+', '  return db.transaction(async (tx) => {'],
        ['+', '    const teamId = await claimInvite(tx, sha256(token))'],
        ['+', '    if (!teamId) return null'],
        ['+', '    await addMember(tx, teamId, userId)'],
        ['+', '    return teamId'],
        ['+', '  })'],
        ['+', '}'],
      ],
    },
    {
      path: 'src/routes/teams.ts',
      from: [24, 24],
      rows: [
        [' ', 'teams.get("/:id/members", listMembers)'],
        ['-', 'teams.post("/:id/members", requireOwner, addMemberDirectly)'],
        ['+', 'teams.post("/:id/invites", requireOwner, async (req, res) => {'],
        ['+', '  await createInvite(req.params.id, req.body.email)'],
        ['+', '  res.status(201).end()'],
        ['+', '})'],
        [' ', ''],
        [' ', 'export default teams'],
      ],
    },
    {
      path: 'db/migrations/0043_team_invites.sql',
      isNew: true,
      from: [0, 1],
      rows: [
        ['+', 'create table team_invites ('],
        ['+', '  id uuid primary key default gen_random_uuid(),'],
        ['+', '  team_id uuid not null references teams (id) on delete cascade,'],
        ['+', '  email text not null,'],
        ['+', '  token_hash text not null unique,'],
        ['+', '  expires_at timestamptz not null,'],
        ['+', '  accepted_at timestamptz'],
        ['+', ');'],
      ],
    },
    {
      path: 'app/settings/team/invite-form.tsx',
      isNew: true,
      from: [0, 1],
      rows: [
        ['+', 'export function InviteForm({ teamId }: { teamId: string }) {'],
        ['+', '  return ('],
        ['+', '    <form action={invite.bind(null, teamId)}>'],
        ['+', '      <Input name="email" type="email" label="Work email" required />'],
        ['+', '      <Button type="submit">Send invite</Button>'],
        ['+', '    </form>'],
        ['+', '  )'],
        ['+', '}'],
      ],
    },
    {
      path: 'src/invites/invites.test.ts',
      isNew: true,
      from: [0, 1],
      rows: [
        ['+', 'it("adds the user to the team", async () => {'],
        ['+', '  expect(await acceptInvite(token, "user_2")).toBe("team_1")'],
        ['+', '})'],
        ['+', 'it("rejects a link after 7 days", async () => {'],
        ['+', '  clock.tick("8d")'],
        ['+', '  expect(await acceptInvite(token, "user_2")).toBeNull()'],
        ['+', '})'],
      ],
    },
  ];
  for (const f of FILES) {
    f.add = f.rows.filter((r) => r[0] === '+').length;
    f.del = f.rows.filter((r) => r[0] === '-').length;
  }
  const TOTAL = FILES.reduce((t, f) => ({ add: t.add + f.add, del: t.del + f.del }), {
    add: 0,
    del: 0,
  });
  const stat = (a, d) =>
    `<span class="num mono" style="white-space:nowrap;font-size:12px;line-height:16px"><span class="ok">+${a}</span>${d ? ` <span class="bad">−${d}</span>` : ''}</span>`;

  const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');
  const TOKEN =
    /(\/\/.*$)|("[^"]*")|\b(import|from|export|async|function|const|await|if|return|new|create|table|text|uuid|timestamptz|primary|key|not|null|default|references|unique)\b/g;
  const paint = (s) =>
    esc(s).replace(
      TOKEN,
      (m, c, q, k) => `<span class="${c ? 'com' : q ? 'str' : 'kw'}">${m}</span>`,
    );

  const ftype = (p) => {
    const [k, t] = p.startsWith('.env')
      ? ['env', 'ENV']
      : p.includes('.test.')
        ? ['test', 'TS']
        : p.endsWith('.sql')
          ? ['sql', 'SQL']
          : p.endsWith('.tsx')
            ? ['tsx', 'TSX']
            : ['ts', 'TS'];
    return `<span class="ft ${k}">${t}</span>`;
  };
  const squares = (a, d) => {
    const g = Math.round((5 * a) / (a + d));
    return `<span class="sq" aria-hidden="true">${[0, 1, 2, 3, 4].map((i) => `<i class="${i < g ? 'a' : 'd'}"></i>`).join('')}</span>`;
  };
  function diff(f) {
    let [o, n] = f.from;
    const rows = f.rows
      .map(([s, c]) => {
        const l = s === '+' ? '' : o++;
        const r = s === '-' ? '' : n++;
        return `<div class="l ${s === '+' ? 'a' : s === '-' ? 'd' : ''}"><span class="n">${l}</span><span class="n">${r}</span><span class="s">${s === '-' ? '−' : s}</span><pre>${paint(c) || ' '}</pre></div>`;
      })
      .join('');
    return `<section class="file" data-file="${f.path}"><header class="file-h">${ftype(f.path)}<span class="p mono">${f.path}</span>${f.isNew ? '<span class="faint">New</span>' : ''}${squares(f.add, f.del)}${stat(f.add, f.del)}</header><div class="code" tabindex="0">${rows}</div></section>`;
  }

  const probe = document.createElement('div');
  probe.style.cssText = 'width:100px;overflow-y:scroll;position:absolute;visibility:hidden';
  document.body.append(probe);
  document.documentElement.style.setProperty('--sb', `${100 - probe.clientWidth}px`);
  probe.remove();
  const $ = (id) => document.getElementById(id);
  document.body.dataset.layout = 'thread';
  const S = {
    view: Q.get('view') || 'chat',
    state: Q.get('state') || 'waiting',
    tab: 'changes',
    mode: 'edits',
    menu: false,
    step: 0,
    provider: 'anthropic',
  };
  const MODES = [
    ['plan', 'clipboard-list', 'Plan', 'Read only. Answers and plans.'],
    ['confirm', 'hand', 'Ask before acting', 'You approve each edit and command.'],
    ['edits', 'file-pen', 'Accept edits', 'Edits go through. Commands wait for you.'],
    ['auto', 'zap', 'Auto', 'Nothing waits for you.'],
  ];
  const PROVIDERS = [
    ['anthropic', 'Anthropic', 'anthropic'],
    ['openai', 'OpenAI', 'openai'],
    ['gemini', 'Gemini', 'geminiColor'],
    ['openrouter', 'OpenRouter', 'openrouter'],
    ['codex', 'ChatGPT (Codex)', 'codex'],
  ];
  const CHECKS = [
    ['Start a fresh sandbox', '3.1 s'],
    ['Apply the diff, nothing else', '0.2 s'],
    ['pnpm test', '21.4 s'],
  ];
  const is = (...x) => x.includes(S.state);
  const ran = () => is('passed', 'opened', 'failed', 'blocked');
  const live = () => is('queued', 'working', 'retry', 'waiting', 'verifying');

  // state: [sidebar icon, class, trail tail, footer icon, footer class, footer text]
  const ENV = {
    path: '.env.production',
    isNew: true,
    from: [0, 1],
    add: 1,
    del: 0,
    rows: [['+', 'EMAIL_API_KEY=example-not-a-real-key']],
  };
  const STATUS = {
    queued: ['clock', '', '', 'clock', 'faint', 'Waiting for a worker'],
    working: ['loader-circle', 'spin', '', 'loader-circle', 'spin', 'Still working'],
    retry: ['loader-circle', 'spin', '', 'loader-circle', 'spin', 'Still working'],
    waiting: ['circle-dot', 'wait', 'n', 'lock', 'faint', 'Unlocks when tests pass'],
    expired: ['circle-dot', 'wait', 'f', 'lock', 'faint', 'Unlocks when tests pass'],
    verifying: ['loader-circle', 'spin', 'xn', 'loader-circle', 'spin', 'Testing on a clean copy'],
    passed: ['circle-dot', 'wait', 'xk', 'circle-check', 'ok', '162 tests passed'],
    opened: ['git-pull-request', 'ok', 'xkk', 'git-pull-request', 'ok', 'Pull request opened'],
    failed: ['x', 'bad', 'xf', 'lock', 'bad', '2 tests fail'],
    blocked: ['shield-alert', 'bad', 'xkf', 'lock', 'bad', 'Remove the secret first'],
    stopped: ['square', '', '', 'lock', 'faint', 'Stopped before testing'],
    budget: ['circle-dot', 'wait', 'f', 'lock', 'faint', 'Unlocks when tests pass'],
    error: ['x', 'bad', 'f', 'lock', 'faint', 'Unlocks when tests pass'],
  };

  const row = (ic, cls, t, extra = '', on = '', view = '') =>
    `<button class="row ${on}" ${view ? `data-view="${view}"` : ''}>${icon(ic, cls)}<span class="t">${t}</span>${extra}</button>`;
  function side() {
    const [ic, cls] = STATUS[S.state];
    const you = cls === 'wait' || cls === 'bad';
    const me = row(
      ic,
      cls,
      'Team invites',
      '',
      S.view === 'chat' || S.view === 'inspect' ? 'on' : '',
      'chat',
    );
    const ago = (t) => `<span class="ago num">${t}</span>`;
    $('side').innerHTML =
      `<div class="bar"><div class="brand">${mark(20)}<span>Tarebox</span></div></div>
<div class="list">${row('plus', '', 'New chat', '', S.view === 'new' ? 'on' : '', 'new')}${row('search', '', 'Search')}
<div class="lab"><span>Needs you</span><span class="num">${you ? 2 : 1}</span></div>${you ? me : ''}${row('circle-dot', 'wait', 'Sessions to Postgres', ago('4m'))}
<div class="lab"><span class="rp">${logo('github', 12)}acme/storefront</span></div>${you ? '' : me}${row('loader-circle', 'spin', 'CSV export for orders', ago('1m'))}${row('git-pull-request', 'ok', 'Audit log for admins', ago('2h'))}${row('git-pull-request', 'ok', 'Split the checkout module', ago('5h'))}
<div class="lab"><span class="rp">${logo('github', 12)}acme/mailer</span></div>${row('git-pull-request', 'ok', 'Batch sending', ago('1d'))}${row('message-square', '', 'How do retries work?', ago('1d'))}</div>
<div class="foot"><span class="ava">O</span><span class="t" style="flex:1">Owner</span><button class="ib hide" data-do="theme" aria-label="Switch theme">${icon('moon')}</button><button class="ib hide" data-view="settings" aria-label="Settings">${icon('settings')}</button></div>`;
  }
  const checks = () =>
    CHECKS.map(([t, d], i) => {
      const bad = S.state === 'failed' && i === 2;
      const st = bad
        ? 'bad'
        : ran() || S.step > i
          ? 'ok'
          : S.state === 'verifying' && S.step === i
            ? 'run'
            : 'idle';
      return `<div class="chk">${icon({ ok: 'circle-check', run: 'loader-circle', bad: 'x', idle: 'circle' }[st], { ok: 'ok', run: 'spin', bad: 'bad', idle: 'faint' }[st])}<span class="${i === 2 ? 'mono sm' : ''}">${t}</span><span class="r num">${bad ? '2 failed, ' : ''}${st === 'ok' || bad ? d : ''}</span></div>`;
    }).join('');
  const step = (ic, t, target, e = '', out = '') =>
    `<details class="stp"><summary>${icon(ic)}<span class="t">${t} <span class="mono">${target}</span></span><span class="e num">${e}</span></summary>${out ? `<pre class="mono">${out}</pre>` : ''}</details>`;
  const worklog = (label, items, open = false) =>
    `<details class="wl" ${open ? 'open' : ''}><summary>${icon('chevron-right')}${label}</summary><div>${items}</div></details>`;
  const note = (cls, ic, title, body, extra = '') =>
    `<section class="card note ${cls}"><header>${icon(ic, cls)}${title}</header><p>${body}</p>${extra}</section>`;

  const READS =
    step(
      'search',
      'Searched for',
      'memberRole',
      '12 matches',
      'src/teams/members.ts:14\nsrc/teams/roles.ts:3\nsrc/routes/teams.ts:25',
    ) +
    step(
      'folder-search',
      'Listed',
      'src/email/*.ts',
      '4 files',
      'src/email/index.ts\nsrc/email/send.ts\nsrc/email/layout.ts\nsrc/email/send.test.ts',
    ) +
    step('file-code', 'Read', 'src/teams/members.ts', '88 lines') +
    step('file-code', 'Read', 'src/email/send.ts', '41 lines');
  const EDITS = FILES.map((f) =>
    step(
      f.isNew ? 'file-plus-corner' : 'pencil',
      f.isNew ? 'Created' : 'Edited',
      f.path,
      stat(f.add, f.del),
    ),
  ).join('');
  const TESTED = step(
    'terminal',
    'Ran',
    'pnpm test src/invites',
    '14 passed',
    ' ✓ src/invites/invites.test.ts (14)\n\n Tests  14 passed (14)',
  );
  const now = (ic, t, target, time) =>
    `<div class="now"><i class="pulse"></i><span class="shim">${t}</span> <span class="mono sm">${target}</span><span class="e num muted">${time}</span></div>`;

  function tail() {
    const testcard = (title, ic, cls, right) =>
      `<section class="card ${cls === 'bad' ? 'red' : ''}"><header>${icon(ic, cls)}${title}<span class="r muted num">${right}</span></header>${checks()}</section>`;
    const plan =
      '<p>The whole flow is in place, from the settings form to joining the team. I want to run the new tests before the full suite.</p>';
    const built = worklog(
      `Worked for 5m 40s, ${ran() || is('verifying') ? 7 : 6} steps`,
      EDITS + (ran() || is('verifying') ? TESTED : ''),
    );
    const meta = `<button class="meta num" data-view="inspect">193k tokens<span>Inspect</span></button>`;
    switch (S.state) {
      case 'queued':
        return now('clock', 'Waiting for a worker', '', '3s');
      case 'working':
        return (
          worklog(
            'Working, 4 steps',
            EDITS.split('</details>').slice(0, 4).join('</details>') + '</details>',
            true,
          ) + now('', 'Creating', 'app/settings/team/invite-form.tsx', '4s')
        );
      case 'retry':
        return built + now('', 'The model is overloaded, retrying, try 2 of 5', '', '6s');
      case 'waiting':
        return `${built}${plan}<section class="card hot"><header>${icon('terminal', 'wait')}Tarebox wants to run a command</header><div class="cmd mono">pnpm test src/invites</div><footer><button class="btn pri" data-do="allow">Approve</button><button class="btn sec" data-do="allow">Allow for this turn</button><button class="btn sec" data-do="deny">Deny</button></footer><div class="exp">Denied on its own after 10 minutes</div></section>`;
      case 'expired':
        return `${built}${plan}<div class="steps"><div>${icon('hand')}Denied <span class="mono">pnpm test src/invites</span></div></div><p>I haven't run the new tests, so treat this as unchecked. Tell me to run them when you're ready, or run them yourself.</p>`;
      case 'verifying':
        return `${built}${testcard('Testing on a clean copy', 'shield-check', '', '')}`;
      case 'passed':
        return `${built}${testcard('Passed on a clean copy', 'shield-check', 'ok', '162 of 162')}<p>Invites work end to end. The commit message is drafted, change it if you want, then create the pull request.</p>${meta}`;
      case 'opened':
        return `${built}${testcard('Passed on a clean copy', 'shield-check', 'ok', '162 of 162')}<a class="card pr">${logo('github', 24)}<span><b>Add team invites with links that expire in 7 days</b><small class="num">#128 from <span class="mono">tarebox/team-invites-4f2a91</span></small></span><span class="open">${icon('git-pull-request')}Open</span></a>${meta}`;
      case 'failed':
        return `${built}${testcard('The tests still fail after this change', 'shield-check', 'bad', '160 of 162')}<div class="log mono"><span class="bad">✗</span> src/routes/teams.test.ts\n  <span class="bad">members can't add people directly</span>\n  expected 404, got 201\n  <span class="bad">owner sees pending invites</span>\n  expected 2, got 0</div><p>Two older tests still expect the route I replaced. I can update them, or keep the old route next to the new one. Which do you want?</p>${meta}`;
      case 'blocked':
        return `${built}${testcard('Passed on a clean copy', 'shield-check', 'ok', '162 of 162')}${note('bad', 'shield-alert', "These changes can't be committed yet", '<span class="mono sm">.env.production</span> is an environment file, which usually holds secrets. Ask Tarebox to remove it from the change.', '<footer><button class="btn sec" data-do="fix">Ask it to remove the file</button></footer>')}${meta}`;
      case 'stopped':
        return `${built}<div class="steps"><div>${icon('square')}Stopped</div></div><p class="muted">The changes so far are kept. Reply to carry on from here.</p>`;
      case 'budget':
        return `${built}${note('wait', 'package', 'This turn hit its token limit', 'Its changes so far are kept. Reply to continue.')}`;
      default:
        return `${built}${note('bad', 'x', 'The model provider returned an error', 'It failed 5 times in a row, so the turn stopped. Your changes are kept.', '<div class="cmd mono">529 overloaded_error</div>')}`;
    }
  }
  const modelpill = () => {
    const p = PROVIDERS.find((x) => x[0] === S.provider);
    return `<button class="pill model" style="margin-left:auto" data-view="settings" title="Change in settings">${logo(p[2], 14)}${p[1]}</button>`;
  };
  const modepill = () => {
    const m = MODES.find((x) => x[0] === S.mode);
    return `<button class="pill" data-do="menu" aria-expanded="${S.menu}">${icon(m[1])}${m[2]}${icon('chevron-down')}</button>`;
  };
  const modemenu = () =>
    S.menu
      ? `<div class="menu">${MODES.map(([k, i, t, d]) => {
          const off = S.provider === 'codex' && (k === 'confirm' || k === 'edits');
          return `<button data-mode="${k}" ${off ? 'disabled' : ''}>${icon(i, 'faint')}<b>${t}</b>${S.mode === k ? icon('check') : '<span></span>'}<small>${off ? 'Not with ChatGPT (Codex)' : d}</small></button>`;
        }).join('')}</div>`
      : '';
  function main() {
    $('mbar').innerHTML =
      `<div class="crumb">${logo('github', 14)}<span class="muted">acme/storefront</span>${icon('chevron-right', 'faint')}<b>Team invites</b></div><button class="btn sec only-s" data-do="rv" style="height:28px">Review</button><span class="br mono only-l">${icon('git-branch')}main</span>`;
    $('thread').className = 'col';
    $('thread').innerHTML =
      `<p class="say">Add team invites. Owners invite people by email, and links expire after 7 days. Plan it first.</p>
<div class="who"><span class="tile">${mark(16)}</span>Tarebox<time>8:05 PM</time></div>
${worklog('Worked for 32s, 5 steps', READS + step('file-code', 'Read', 'src/routes/teams.ts', '61 lines'))}
<p>Here's how I'd build it:</p>
<ol class="plan">${[
        ['A table for invites that stores only a hash of each link', 1],
        ['Create and accept, where each link works once', 2],
        ['An owner-only API route and a form in team settings', 2],
        ['Tests for expiry, reuse and permissions', 1],
      ]
        .map(
          ([t, c], i) =>
            `<li>${S.state === 'queued' || (S.state === 'working' && i > 1) ? icon('circle', 'faint') : icon('circle-check', 'ok')}<span>${t}</span><span class="f num">${c} file${c > 1 ? 's' : ''}</span></li>`,
        )
        .join('')}</ol>
<p class="say">Good. Build it.</p>
<div class="who"><span class="tile">${mark(16)}</span>Tarebox<time>8:07 PM</time></div>${tail()}`;
    $('comp').innerHTML =
      `<div style="position:relative">${modemenu()}<div class="box"><textarea aria-label="Message" placeholder="${live() ? 'You can reply when this turn finishes' : 'Reply, or ask for the next change'}"></textarea><div class="tools">${modepill()}${modelpill()}${live() ? `<button class="send stop" data-do="stop" aria-label="Stop">${icon('square')}</button>` : `<button class="send" aria-label="Send">${icon('arrow-up')}</button>`}</div></div></div>`;
  }
  function rev() {
    const t = (k, l, n) =>
      `<button class="tab" role="tab" aria-selected="${S.tab === k}" data-tab="${k}">${l}${n}</button>`;
    const [, , , fi, fc, ft] = STATUS[S.state];
    const none = S.state === 'queued';
    const files = none
      ? []
      : S.state === 'working'
        ? FILES.slice(0, 4)
        : S.state === 'blocked'
          ? [ENV, ...FILES]
          : FILES;
    const add = files.reduce((n, f) => n + f.add, 0),
      del = files.reduce((n, f) => n + f.del, 0);
    const run2 = S.state === 'verifying' && S.step === 2;
    const big = S.state === 'failed' ? '160' : ran() ? '162' : run2 ? 'Running' : 'Not run yet';
    const dots = `<div class="dots ${ran() ? 'all' : run2 ? 'go' : ''}" aria-hidden="true">${Array.from({ length: 162 }, (_, i) => `<i class="${S.state === 'failed' && (i === 57 || i === 61) ? 'no' : ''}" style="--n:${i}"></i>`).join('')}</div>`;
    const commit =
      S.state === 'opened'
        ? `<section class="commits">${icon('git-commit-horizontal', 'faint')}<span class="t">Add team invites with links that expire in 7 days</span><span class="mono muted">9c41e07</span></section>`
        : '';
    const empty = `<div class="empty">${icon('file-diff')}<b>No changes yet</b><span>Files Tarebox edits in this chat show up here.</span></div>`;
    $('rev').innerHTML =
      `<div class="bar" role="tablist">${t('changes', 'Changes', `<span class="faint num">${files.length}</span>`)}${t('checks', 'Checks', S.state === 'failed' || S.state === 'blocked' ? icon('x', 'bad') : ran() ? icon('check', 'ok') : '')}<span style="flex:1"></span>${none ? '' : stat(add, del)}<button class="ib only-s" data-do="rv" aria-label="Back to chat">${icon('x')}</button></div>
<div class="panes">${
        S.tab === 'changes'
          ? `<nav id="tree">${files.map((f, i) => `<button class="row ${i ? '' : 'on'}" data-go="${f.path}">${icon('file-code')}<span class="t">${f.path.split('/').pop()}</span>${stat(f.add, f.del)}</button>`).join('')}</nav><div class="pane">${none ? empty : `<div class="sum num"><div><b>${files.length}</b>files</div><div><b>${add + del}</b>lines changed</div><div><b>${files.filter((f) => f.isNew).length}</b>new files</div></div>${commit}${files.map(diff).join('')}`}</div>`
          : `<div class="pane"><div class="grid"><header><b class="num">${big}</b><span>${ran() ? 'of 162 tests passed' : '162 tests'}</span></header>${dots}</div><div class="clist">${checks()}</div><div class="clist scan"><div class="chk">${icon(S.state === 'blocked' ? 'shield-alert' : none ? 'circle' : 'circle-check', S.state === 'blocked' ? 'bad' : none ? 'faint' : 'ok')}<span>Secrets</span><span class="r">${S.state === 'blocked' ? '.env.production' : 'None found'}</span></div><div class="chk">${icon(none ? 'circle' : 'circle-check', none ? 'faint' : 'ok')}<span>Workflow edits</span><span class="r">None</span></div><div class="chk">${icon(none ? 'circle' : 'circle-check', none ? 'faint' : 'ok')}<span>Rewritten tests</span><span class="r">None</span></div></div>${is('passed', 'opened') ? '<div class="log mono"><span class="faint">$ pnpm test</span>\n\n <span class="ok">✓</span> src/invites/invites.test.ts (14)\n <span class="ok">✓</span> src/orders/fulfil.test.ts (31)\n <span class="ok">✓</span> src/cart/total.test.ts (24)\n <span class="faint">… 12 more files</span>\n\n Tests  162 passed (162)\n Time   21.4 s</div>' : ''}</div>`
      }</div>
<div id="ship"><div class="fld"><label for="msg">Commit message</label><input id="msg" value="${is('passed', 'opened', 'blocked') ? 'Add team invites with links that expire in 7 days' : ''}" placeholder="Drafted once the tests pass" ${S.state === 'passed' ? '' : 'disabled'}></div><div class="act"><div class="g">${icon(fi, fc)}<span class="t ${fc === 'faint' || fc === 'spin' ? 'muted' : ''}">${ft}</span></div>${S.state === 'opened' ? `<button class="btn sec">${logo('github', 14)}View #128</button>` : `<button class="btn sec" ${S.state === 'passed' ? '' : 'disabled'}>Commit</button><button class="btn pri" data-do="pr" ${S.state === 'passed' ? '' : 'disabled'}>${icon('git-pull-request')}Create PR</button>`}</div></div>`;
  }
  const IDEAS = [
    ['plus', 'Build a feature', 'Add CSV export to the orders page.'],
    ['database', 'Run a migration', 'Move sessions from Redis to Postgres.'],
    ['folder-git-2', 'Restructure a module', "Split checkout.ts. Don't change what it does."],
    ['eye', 'Explain the code', 'How do retries work in the mailer?'],
  ];
  const REPOS = [
    ['acme/storefront', 'private'],
    ['acme/mailer', 'private'],
    ['acme/docs', 'public'],
  ];
  const VIEWS = {
    new: [
      'New chat',
      () =>
        `<div class="top"><h1>What should I work on?</h1></div><div style="position:relative">${modemenu()}<div class="box"><textarea aria-label="Describe a job" placeholder="Describe the job like you'd tell a teammate"></textarea><div class="tools">${modepill()}${modelpill()}<button class="send" aria-label="Start">${icon('arrow-up')}</button></div><div class="set"><button><small>Repository</small><span class="rp">${logo('github', 14)}acme/storefront</span></button><button><small>Branch</small><span class="rp">${icon('git-branch')}main</span></button></div></div></div><div class="ideas">${IDEAS.map(([i, t, d]) => `<button data-idea="${esc(d).replace(/"/g, '&quot;')}"><span class="ic">${icon(i)}</span><b>${t}</b><small>${d}</small></button>`).join('')}</div>`,
    ],
    settings: [
      'Settings',
      () =>
        `<h1>Settings</h1><section class="sect"><h2>Model</h2><p class="muted">New chats use this. A chat keeps the model it started with.</p><div class="provs" role="radiogroup" aria-label="Provider">${PROVIDERS.map(([k, n, l]) => `<button role="radio" aria-checked="${S.provider === k}" data-prov="${k}">${logo(l, 24)}<b>${n}</b><small>${k === 'codex' ? 'Plan and Auto only' : 'All four modes'}</small></button>`).join('')}</div><div class="fld"><label for="model">Model</label><input id="model" placeholder="Provider default"></div><div><button class="btn pri">Save</button></div></section><section class="sect"><h2>GitHub</h2><p class="muted">The Tarebox GitHub App can see 3 repos.</p><div class="clist">${REPOS.map(([r, v]) => `<div class="chk">${logo('github', 16)}<span class="mono sm">${r}</span><span class="r">${v}</span></div>`).join('')}</div><div><button class="btn sec">Add or remove repos on GitHub</button></div></section>`,
    ],
    inspect: [
      'Run details',
      () =>
        `<button class="back" data-view="chat">${icon('chevron-right')}Team invites</button><h1>Good. Build it.</h1><div class="sum four num">${[
          ['7', 'steps'],
          ['184k', 'input tokens'],
          ['9.2k', 'output tokens'],
          ['6m 12s', 'total'],
        ]
          .map(([a, b]) => `<div><b>${a}</b>${b}</div>`)
          .join(
            '',
          )}</div><section class="sect"><h2>Where the time went</h2><div class="time num">${[
          ['Clone the repo', 1.8],
          ['Start the sandbox', 0.9],
          ['Install dependencies', 6.4],
          ['Agent', 338.2],
          ['Test on a clean copy', 24.7],
        ]
          .map(
            ([n, v]) =>
              `<div><span>${n}</span><i style="--w:${((v / 338.2) * 100).toFixed(1)}%"></i><span class="muted">${v > 60 ? '5m 38s' : `${v} s`}</span></div>`,
          )
          .join(
            '',
          )}</div></section><section class="sect"><h2>Activity</h2><div>${EDITS}${TESTED}</div></section>`,
    ],
  };
  function page() {
    const [title, html] = VIEWS[S.view];
    $('mbar').innerHTML = `<div class="crumb"><b>${title}</b></div>`;
    $('thread').className = `col v-${S.view}`;
    $('thread').innerHTML = html();
  }
  function draw() {
    document.body.classList.toggle('new', S.view !== 'chat');
    side();
    if (S.view === 'chat') {
      main();
      rev();
    } else page();
    tell();
  }
  function tell() {
    if (parent !== window) parent.postMessage({ tarebox: S.state }, location.origin);
  }
  function to(state) {
    S.state = state;
    S.step = 0;
    update();
  }
  // Another screen may have something typed in it, so only the chat is redrawn.
  function update() {
    if (S.view !== 'chat') {
      side();
      return tell();
    }
    draw();
    $('scroll').scrollTop = 1e5;
  }
  function verify() {
    S.tab = 'checks';
    to('verifying');
    [700, 1100, 2600].forEach((ms, i) =>
      setTimeout(() => {
        if (S.state !== 'verifying') return;
        S.step = i + 1;
        if (i === 2) S.state = 'passed';
        update();
      }, ms),
    );
  }
  document.addEventListener('click', (e) => {
    const b = e.target.closest('button');
    const again = () => (S.view === 'chat' ? main() : page());
    if (!b) {
      if (S.menu) {
        S.menu = false;
        again();
      }
      return;
    }
    const d = b.dataset;
    if (d.view) {
      S.view = d.view;
      S.menu = false;
      draw();
      $('scroll').scrollTop = S.view === 'chat' ? 1e5 : 0;
    } else if (d.idea) {
      const t = $('thread').querySelector('textarea');
      t.value = d.idea;
      t.focus();
    } else if (d.prov) {
      S.provider = d.prov;
      if (d.prov === 'codex' && S.mode !== 'plan') S.mode = 'auto';
      page();
    } else if (d.do === 'allow' || d.do === 'fix') verify();
    else if (d.do === 'deny') to('expired');
    else if (d.do === 'stop') to('stopped');
    else if (d.do === 'theme') {
      const r = document.documentElement.dataset;
      r.theme = r.theme === 'dark' ? 'light' : 'dark';
    } else if (d.do === 'pr') to('opened');
    else if (d.do === 'menu') {
      S.menu = !S.menu;
      again();
    } else if (d.do === 'rv') document.body.classList.toggle('rv');
    else if (d.mode) {
      S.mode = d.mode;
      S.menu = false;
      again();
    } else if (d.tab) {
      S.tab = d.tab;
      rev();
    } else if (d.go) {
      document.querySelectorAll('#tree .row').forEach((r) => r.classList.toggle('on', r === b));
      document.querySelector(`[data-file="${d.go}"]`).scrollIntoView({ block: 'nearest' });
    }
  });
  if (Q.get('tab')) S.tab = Q.get('tab');
  draw();
  $('scroll').scrollTop = S.view === 'chat' ? 1e5 : 0;
  if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
    let on = true;
    ['pointerdown', 'keydown'].forEach((t) =>
      addEventListener(t, () => {
        on = false;
      }),
    );
    const wait = (ms) => new Promise((r) => setTimeout(r, ms));
    (async () => {
      while (on) {
        await wait(3500);
        if (!on) break;
        verify();
        await wait(6500);
        if (!on) break;
        S.tab = 'changes';
        to('opened');
        await wait(4500);
        if (!on) break;
        to('waiting');
      }
    })();
  }
})();
