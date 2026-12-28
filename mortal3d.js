/* 凡人修仙传 · 人界 3D 世界地图
 * three.js (r149, UMD) + 自写轨道控制
 */
(function () {
  'use strict';

  var D = window.MORTAL3D;
  if (!D || !window.THREE) { return; }

  var stage = document.getElementById('stage');
  var labelsLayer = document.getElementById('labels');

  /* ---------- renderer / scene / camera ---------- */
  var renderer;
  try {
    renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
  } catch (err) {
    var fb = document.getElementById('fallback');
    if (fb) fb.hidden = false;
    return;
  }
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.outputEncoding = THREE.sRGBEncoding;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.06;
  stage.appendChild(renderer.domElement);

  var scene = new THREE.Scene();
  scene.background = new THREE.Color(0x070b10);
  scene.fog = new THREE.FogExp2(0x070b10, 0.0016);

  var camera = new THREE.PerspectiveCamera(42, window.innerWidth / window.innerHeight, 0.5, 2600);

  scene.add(new THREE.HemisphereLight(0xa9c7d8, 0x2a2218, 0.92));
  var sun = new THREE.DirectionalLight(0xffe0b0, 1.1);
  sun.position.set(40, 90, 20);
  scene.add(sun);
  var fill = new THREE.DirectionalLight(0x7fa8c0, 0.35);
  fill.position.set(-40, 40, -40);
  scene.add(fill);

  /* ---------- starfield ---------- */
  (function stars() {
    var g = new THREE.BufferGeometry();
    var n = 900;
    var pos = new Float32Array(n * 3);
    for (var i = 0; i < n; i++) {
      var r = 380 + Math.random() * 420;
      var th = Math.random() * Math.PI * 2;
      var ph = Math.acos(2 * Math.random() - 1);
      pos[i * 3] = r * Math.sin(ph) * Math.cos(th);
      pos[i * 3 + 1] = r * Math.cos(ph) * 0.65 + 70;
      pos[i * 3 + 2] = r * Math.sin(ph) * Math.sin(th);
    }
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    var m = new THREE.PointsMaterial({
      color: 0x9db3c4, size: 1.25, sizeAttenuation: true, transparent: true, opacity: 0.66
    });
    scene.add(new THREE.Points(g, m));
  })();

  /* ---------- ocean ---------- */
  function oceanTexture() {
    var c = document.createElement('canvas');
    c.width = c.height = 1024;
    var ctx = c.getContext('2d');
    var grd = ctx.createRadialGradient(512, 512, 60, 512, 512, 740);
    grd.addColorStop(0, '#16414d');
    grd.addColorStop(0.45, '#0d2c36');
    grd.addColorStop(1, '#071019');
    ctx.fillStyle = grd;
    ctx.fillRect(0, 0, 1024, 1024);
    for (var i = 0; i < 2600; i++) {
      ctx.fillStyle = 'rgba(130,180,190,' + (Math.random() * 0.05) + ')';
      ctx.fillRect(Math.random() * 1024, Math.random() * 1024, 1, 1);
    }
    var t = new THREE.CanvasTexture(c);
    t.encoding = THREE.sRGBEncoding;
    return t;
  }
  var ocean = new THREE.Mesh(
    new THREE.PlaneGeometry(900, 900, 1, 1),
    new THREE.MeshBasicMaterial({ map: oceanTexture() })
  );
  ocean.rotation.x = -Math.PI / 2;
  ocean.position.y = -0.05;
  scene.add(ocean);

  /* ---------- helpers ---------- */
  function blobPoints(cx, cz, rx, rz, seed) {
    var pts = [];
    var N = 72;
    for (var i = 0; i < N; i++) {
      var a = i / N * Math.PI * 2;
      var w = 1 + 0.11 * Math.sin(a * 3 + seed * 2.7) + 0.055 * Math.sin(a * 5 + seed * 5.1) + 0.03 * Math.sin(a * 8 + seed * 9.3);
      pts.push([cx + Math.cos(a) * rx * w, cz + Math.sin(a) * rz * w]);
    }
    return pts;
  }

  function shapeFrom(pts) {
    var s = new THREE.Shape();
    s.moveTo(pts[0][0], -pts[0][1]);
    for (var i = 1; i < pts.length; i++) s.lineTo(pts[i][0], -pts[i][1]);
    s.closePath();
    return s;
  }

  function addLand(pts, color, depth, seed) {
    var shape = shapeFrom(pts);
    var geo = new THREE.ExtrudeGeometry(shape, {
      depth: depth, bevelEnabled: true, bevelThickness: 0.42, bevelSize: 0.65,
      bevelSegments: 2, curveSegments: 1, steps: 1
    });
    geo.rotateX(-Math.PI / 2);

    // subtle relief on the top surface
    var pos = geo.attributes.position;
    for (var i = 0; i < pos.count; i++) {
      var y = pos.getY(i);
      if (y > 0.8) {
        var x = pos.getX(i), z = pos.getZ(i);
        var n = Math.sin(x * 0.35 + seed) * 0.5 + Math.cos(z * 0.4 + seed * 2.1) * 0.5;
        pos.setY(i, y + n * 0.22);
      }
    }
    geo.computeVertexNormals();

    var mat = new THREE.MeshStandardMaterial({ color: color, roughness: 0.96, metalness: 0.02, flatShading: true });
    var mesh = new THREE.Mesh(geo, mat);
    scene.add(mesh);

    // coast line
    var loopPts = [];
    for (var j = 0; j < pts.length; j++) loopPts.push(new THREE.Vector3(pts[j][0], depth + 0.16, pts[j][1]));
    var lineGeo = new THREE.BufferGeometry().setFromPoints(loopPts);
    var line = new THREE.LineLoop(lineGeo, new THREE.LineBasicMaterial({
      color: 0xe4bd7d, transparent: true, opacity: 0.42
    }));
    scene.add(line);

    return mesh;
  }

  /* ---------- land ---------- */
  D.regions.forEach(function (r) {
    addLand(blobPoints(r.cx, r.cz, r.rx, r.rz, r.seed), r.color, 2.2, r.seed);
  });

  D.isles.forEach(function (isl, i) {
    var r = isl[2];
    addLand(blobPoints(isl[0], isl[1], r, r * 0.82, i * 1.37 + 0.4), 0x8f8156, 1.25, i * 1.37 + 0.4);
  });

  /* ---------- peaks ---------- */
  D.peaks.forEach(function (pk) {
    var h = pk[2], rad = pk[3];
    var geo = new THREE.ConeGeometry(rad, h, 5, 1);
    var mat = new THREE.MeshStandardMaterial({ color: 0x8e8a72, roughness: 0.98, flatShading: true });
    var m = new THREE.Mesh(geo, mat);
    m.position.set(pk[0], 2.2 + h / 2, pk[1]);
    scene.add(m);
  });

  /* ---------- labels ---------- */
  var labelObjs = [];
  var labelsVisible = true;

  function makeLabel(text, cls) {
    var el = document.createElement('div');
    el.className = cls;
    el.textContent = text;
    labelsLayer.appendChild(el);
    return el;
  }

  // region labels
  D.regionLabels.forEach(function (rl) {
    var el = makeLabel(rl.name, 'rlabel');
    labelObjs.push({ el: el, pos: new THREE.Vector3(rl.x, 4.6, rl.z) });
  });

  /* ---------- places ---------- */
  var P = {};
  D.places.forEach(function (p) { P[p.id] = p; });

  var pickables = [];
  var markerGroups = {};

  function glowTexture() {
    var c = document.createElement('canvas');
    c.width = c.height = 64;
    var ctx = c.getContext('2d');
    var grd = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
    grd.addColorStop(0, 'rgba(255,225,160,1)');
    grd.addColorStop(0.4, 'rgba(255,190,100,0.45)');
    grd.addColorStop(1, 'rgba(255,180,80,0)');
    ctx.fillStyle = grd;
    ctx.fillRect(0, 0, 64, 64);
    return new THREE.CanvasTexture(c);
  }
  var glowTex = glowTexture();

  D.places.forEach(function (p) {
    var isAscend = p.kind === '飞升';
    var isSecret = p.kind === '秘境' || p.kind === '禁地' || p.kind === '险地';
    var color = isAscend ? 0xff6a45 : (isSecret ? 0xe0663f : 0xe6bd7a);

    var grp = new THREE.Group();
    grp.position.set(p.x, 0, p.z);

    // stem
    var stemGeo = new THREE.BufferGeometry().setFromPoints([
      new THREE.Vector3(0, 2.5, 0), new THREE.Vector3(0, 4.2, 0)
    ]);
    grp.add(new THREE.Line(stemGeo, new THREE.LineBasicMaterial({ color: color, transparent: true, opacity: 0.72 })));

    // dot
    var dot = new THREE.Mesh(
      new THREE.SphereGeometry(0.5, 12, 12),
      new THREE.MeshBasicMaterial({ color: color })
    );
    dot.position.y = 4.2;
    grp.add(dot);

    // glow sprite
    var sprite = new THREE.Sprite(new THREE.SpriteMaterial({
      map: glowTex, color: color, transparent: true, opacity: 0.5, depthWrite: false
    }));
    sprite.position.y = 4.2;
    sprite.scale.set(3.4, 3.4, 1);
    grp.add(sprite);

    // ground ring
    var ring = new THREE.Mesh(
      new THREE.RingGeometry(0.9, 1.15, 24),
      new THREE.MeshBasicMaterial({ color: color, transparent: true, opacity: 0.4, side: THREE.DoubleSide })
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 2.34;
    grp.add(ring);

    scene.add(grp);
    markerGroups[p.id] = grp;

    // invisible pick sphere
    var pick = new THREE.Mesh(
      new THREE.SphereGeometry(1.8, 8, 8),
      new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false })
    );
    pick.position.set(p.x, 4.2, p.z);
    pick.userData.id = p.id;
    scene.add(pick);
    pickables.push(pick);

    // clickable label
    var el = document.createElement('button');
    el.type = 'button';
    el.className = 'plabel';
    el.textContent = p.name;
    el.setAttribute('aria-label', p.name + ' · ' + p.region);
    el.addEventListener('click', function (ev) { ev.stopPropagation(); selectPlace(p.id); });
    labelsLayer.appendChild(el);

    labelObjs.push({
      el: el, pos: new THREE.Vector3(p.x, 5.55, p.z), placeId: p.id
    });
  });

  /* ---------- route ---------- */
  var routePts = D.route.map(function (id) {
    var p = P[id];
    return new THREE.Vector3(p.x, 5.2, p.z);
  });
  var routeCurve = new THREE.CatmullRomCurve3(routePts, false, 'catmullrom', 0.3);

  var routeGroup = new THREE.Group();
  routeGroup.visible = false;
  routeGroup.add(new THREE.Mesh(
    new THREE.TubeGeometry(routeCurve, 260, 0.16, 4, false),
    new THREE.MeshBasicMaterial({ color: 0xff7d4f, transparent: true, opacity: 0.68, depthWrite: false })
  ));
  routeGroup.add(new THREE.Mesh(
    new THREE.TubeGeometry(routeCurve, 260, 0.5, 4, false),
    new THREE.MeshBasicMaterial({ color: 0xff6a3a, transparent: true, opacity: 0.09, depthWrite: false })
  ));
  scene.add(routeGroup);

  var flyer = new THREE.Mesh(
    new THREE.SphereGeometry(0.75, 12, 12),
    new THREE.MeshBasicMaterial({ color: 0xffe2a0 })
  );
  flyer.visible = false;
  scene.add(flyer);

  /* ---------- view / orbit control ---------- */
  var SMALL = window.innerWidth < 760;
  var DEFAULT = {
    target: new THREE.Vector3(0, 0, 8),
    radius: SMALL ? 300 : 168,
    theta: 0,
    phi: 0.94
  };
  var view = {
    target: DEFAULT.target.clone(),
    radius: DEFAULT.radius,
    theta: DEFAULT.theta,
    phi: DEFAULT.phi
  };

  function applyView() {
    var sp = Math.sin(view.phi), cp = Math.cos(view.phi);
    camera.position.set(
      view.target.x + view.radius * sp * Math.sin(view.theta),
      view.target.y + view.radius * cp,
      view.target.z + view.radius * sp * Math.cos(view.theta)
    );
    camera.lookAt(view.target);
  }
  applyView();

  var drag = null;

  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }

  renderer.domElement.addEventListener('pointerdown', function (e) {
    drag = { x: e.clientX, y: e.clientY, theta: view.theta, phi: view.phi, moved: 0 };
    try { renderer.domElement.setPointerCapture(e.pointerId); } catch (err) {}
  });

  window.addEventListener('pointermove', function (e) {
    if (drag) {
      var dx = e.clientX - drag.x, dy = e.clientY - drag.y;
      drag.moved = Math.max(drag.moved, Math.sqrt(dx * dx + dy * dy));
      view.theta = drag.theta - dx * 0.0052;
      view.phi = clamp(drag.phi - dy * 0.0042, 0.13, 1.45);
      applyView();
    }
  });

  window.addEventListener('pointerup', function (e) {
    if (!drag) return;
    var moved = drag.moved;
    drag = null;
    if (moved < 5) {
      var id = pickAt(e.clientX, e.clientY);
      if (id) selectPlace(id);
    }
  });

  renderer.domElement.addEventListener('wheel', function (e) {
    e.preventDefault();
    view.radius = clamp(view.radius * Math.exp(e.deltaY * 0.0011), 42, 380);
    applyView();
  }, { passive: false });

  renderer.domElement.addEventListener('pointermove', function (e) {
    if (drag) return;
    document.body.style.cursor = pickAt(e.clientX, e.clientY) ? 'pointer' : '';
  });

  /* ---------- picking ---------- */
  var raycaster = new THREE.Raycaster();
  var ndc = new THREE.Vector2();

  function pickAt(clientX, clientY) {
    var rect = renderer.domElement.getBoundingClientRect();
    ndc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    ndc.y = -((clientY - rect.top) / rect.height) * 2 + 1;
    raycaster.setFromCamera(ndc, camera);
    var hits = raycaster.intersectObjects(pickables, false);
    return hits.length ? hits[0].object.userData.id : null;
  }

  /* ---------- panel ---------- */
  var panel = document.getElementById('panel');
  var pKind = document.getElementById('pKind');
  var pRegion = document.getElementById('pRegion');
  var pName = document.getElementById('pName');
  var pLook = document.getElementById('pLook');
  var pQuote = document.getElementById('pQuote');
  var pSrc = document.getElementById('pSrc');
  var pStory = document.getElementById('pStory');
  var pHint = document.getElementById('pHint');
  var closeBtn = document.getElementById('closeBtn');

  function showIntro() {
    pKind.textContent = '概览';
    pRegion.textContent = '';
    pName.textContent = '人界';
    pLook.textContent = '人界是下界，也是韩立出生的地方。炼气 → 筑基 → 结丹 → 元婴 → 化神，五境走完，才能击碎虚空、飞升灵界。';
    pQuote.hidden = true;
    pSrc.hidden = true;
    pStory.hidden = true;
    pHint.hidden = false;
    closeBtn.hidden = true;
    if (selectedEl) selectedEl.classList.remove('sel');
    selectedId = null;
  }

  var selectedId = null;
  var selectedEl = null;

  function selectPlace(id) {
    var p = P[id];
    if (!p) return;
    selectedId = id;
    if (selectedEl) selectedEl.classList.remove('sel');
    for (var i = 0; i < labelObjs.length; i++) {
      if (labelObjs[i].placeId === id) { selectedEl = labelObjs[i].el; break; }
    }
    if (selectedEl) selectedEl.classList.add('sel');

    pKind.textContent = p.kind;
    pRegion.textContent = p.region;
    pName.textContent = p.name;
    pLook.textContent = p.look;
    pQuote.textContent = p.quote;
    pQuote.hidden = false;
    pSrc.textContent = '—— ' + p.src;
    pSrc.hidden = false;
    pStory.textContent = p.story || '';
    pStory.hidden = !p.story;
    pHint.hidden = true;
    closeBtn.hidden = false;

    // on small screens, make sure the panel is visible (scroll to it)
    if (window.innerWidth < 760) panel.scrollTop = 0;
  }

  closeBtn.addEventListener('click', showIntro);
  showIntro();

  /* ---------- buttons ---------- */
  var btnRoute = document.getElementById('btnRoute');
  var btnSpin = document.getElementById('btnSpin');
  var btnReset = document.getElementById('btnReset');
  var routeStep = document.getElementById('routeStep');

  var routeOn = false, routePlaying = false, routeT = 0;
  var spinOn = false;

  btnRoute.addEventListener('click', function () {
    routeOn = !routeOn;
    routeGroup.visible = routeOn;
    flyer.visible = routeOn;
    btnRoute.textContent = routeOn ? '■ 停止路线' : '▶ 韩立路线';
    btnRoute.classList.toggle('on', routeOn);
    if (routeOn) { routeT = 0; routePlaying = true; }
    else { routePlaying = false; routeStep.textContent = ''; }
  });

  btnSpin.addEventListener('click', function () {
    spinOn = !spinOn;
    btnSpin.classList.toggle('on', spinOn);
    btnSpin.textContent = spinOn ? '↻ 停止旋转' : '↻ 自动旋转';
  });

  btnReset.addEventListener('click', function () {
    view.target.copy(DEFAULT.target);
    view.radius = DEFAULT.radius;
    view.theta = DEFAULT.theta;
    view.phi = DEFAULT.phi;
    applyView();
  });

  window.addEventListener('keydown', function (e) {
    if (e.key === 'Escape') showIntro();
  });

  /* ---------- label projection ---------- */
  var v3 = new THREE.Vector3();
  function updateLabels() {
    for (var i = 0; i < labelObjs.length; i++) {
      var o = labelObjs[i];
      v3.copy(o.pos).project(camera);
      var visible = v3.z < 1 && labelsVisible;
      if (!visible) { o.el.style.display = 'none'; continue; }
      o.el.style.display = '';
      var x = (v3.x * 0.5 + 0.5) * window.innerWidth;
      var y = (-v3.y * 0.5 + 0.5) * window.innerHeight;
      o.el.style.transform = 'translate(-50%, -50%) translate(' + x.toFixed(1) + 'px,' + y.toFixed(1) + 'px)';
    }
  }

  /* ---------- resize ---------- */
  window.addEventListener('resize', function () {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
  });

  /* ---------- animation ---------- */
  var last = performance.now();
  var stepShown = -1;

  function frame(now) {
    requestAnimationFrame(frame);
    var dt = Math.min(0.05, (now - last) / 1000);
    last = now;

    if (spinOn && !drag) {
      view.theta += dt * 0.1;
      applyView();
    }

    if (routeOn) {
      if (routePlaying) {
        routeT += dt * 0.035;
        if (routeT >= 1) { routeT = 1; routePlaying = false; }
      }
      var pt = routeCurve.getPointAt(clamp(routeT, 0, 1));
      flyer.position.copy(pt);

      var step = Math.min(D.route.length - 1, Math.floor(routeT * (D.route.length - 1) + 0.00001));
      if (step !== stepShown) {
        stepShown = step;
        var name = P[D.route[step]].name;
        routeStep.textContent = '第 ' + (step + 1) + ' 站 · ' + name;
      }
      // flyer bob
      flyer.position.y += Math.sin(now * 0.004) * 0.12;
    } else {
      stepShown = -1;
    }

    updateLabels();
    renderer.render(scene, camera);
  }

  requestAnimationFrame(frame);

  /* ---------- expose for debug ---------- */
  window.__mortal3d = {
    scene: scene, camera: camera, view: view, applyView: applyView,
    selectPlace: selectPlace, showIntro: showIntro
  };

  /* deep link: ?place=<id> / ?route=1 / ?spin=1 */
  try {
    var qs = new URLSearchParams(window.location.search);
    if (qs.get('place')) selectPlace(qs.get('place'));
    if (qs.get('route')) btnRoute.click();
    if (qs.get('spin')) btnSpin.click();
  } catch (err) {}

  // signal for headless test
  document.documentElement.setAttribute('data-ready', '1');
})();
