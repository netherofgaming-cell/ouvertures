/* Moteur de jeu de l'appli « Mes ouvertures » : propose le meilleur coup et joue l'adversaire.
   Recherche alpha-bêta (approfondissement itératif, table de transposition, coup nul, réductions tardives, quiescence),
   évaluation matériel + tables de cases (début et finale), pions passés, paire de fous, mat du roi seul.
   S'utilise comme script (IA.chercher, IA.jouerNiveau) ou comme Web Worker (messages { id, type, pos, historique, demi, temps, niveau }).
   Positions au format de moteur.js : { b: 64 cases (a1 = 0) "PNBRQK" / "pnbrqk" / null, trait: "w" | "b", roques: "KQkq", ep: case ou -1 }. */
(function (racine) {
  "use strict";
  const PION = 1, CAV = 2, FOU = 3, TOUR = 4, DAME = 5, ROI = 6;
  const VAL = [0, 100, 320, 330, 500, 900, 0];
  const PHASE = [0, 0, 1, 1, 2, 4, 0];
  const MAT = 30000, EXACT = 1, BAS = 2, HAUT = 3;
  const LETTRE = { p: PION, n: CAV, b: FOU, r: TOUR, q: DAME, k: ROI };
  const D_CAV = [33, 31, 18, 14, -33, -31, -18, -14], D_ROI = [1, -1, 16, -16, 15, 17, -15, -17];
  const D_FOU = [15, 17, -15, -17], D_TOUR = [1, -1, 16, -16];
  const PASSE = [0, 5, 10, 20, 35, 60, 100, 0];

  /* Tables de cases du point de vue des Blancs, rangée 8 en premier */
  const T_P = [0, 0, 0, 0, 0, 0, 0, 0, 50, 50, 50, 50, 50, 50, 50, 50, 10, 10, 20, 30, 30, 20, 10, 10, 5, 5, 10, 25, 25, 10, 5, 5,
    0, 0, 0, 20, 20, 0, 0, 0, 5, -5, -10, 0, 0, -10, -5, 5, 5, 10, 10, -20, -20, 10, 10, 5, 0, 0, 0, 0, 0, 0, 0, 0];
  const T_PF = [0, 0, 0, 0, 0, 0, 0, 0, 80, 80, 80, 80, 80, 80, 80, 80, 50, 50, 50, 50, 50, 50, 50, 50, 30, 30, 30, 30, 30, 30, 30, 30,
    20, 20, 20, 20, 20, 20, 20, 20, 10, 10, 10, 10, 10, 10, 10, 10, 5, 5, 5, 5, 5, 5, 5, 5, 0, 0, 0, 0, 0, 0, 0, 0];
  const T_N = [-50, -40, -30, -30, -30, -30, -40, -50, -40, -20, 0, 0, 0, 0, -20, -40, -30, 0, 10, 15, 15, 10, 0, -30, -30, 5, 15, 20, 20, 15, 5, -30,
    -30, 0, 15, 20, 20, 15, 0, -30, -30, 5, 10, 15, 15, 10, 5, -30, -40, -20, 0, 5, 5, 0, -20, -40, -50, -40, -30, -30, -30, -30, -40, -50];
  const T_B = [-20, -10, -10, -10, -10, -10, -10, -20, -10, 0, 0, 0, 0, 0, 0, -10, -10, 0, 5, 10, 10, 5, 0, -10, -10, 5, 5, 10, 10, 5, 5, -10,
    -10, 0, 10, 10, 10, 10, 0, -10, -10, 10, 10, 10, 10, 10, 10, -10, -10, 5, 0, 0, 0, 0, 5, -10, -20, -10, -10, -10, -10, -10, -10, -20];
  const T_R = [0, 0, 0, 0, 0, 0, 0, 0, 5, 10, 10, 10, 10, 10, 10, 5, -5, 0, 0, 0, 0, 0, 0, -5, -5, 0, 0, 0, 0, 0, 0, -5,
    -5, 0, 0, 0, 0, 0, 0, -5, -5, 0, 0, 0, 0, 0, 0, -5, -5, 0, 0, 0, 0, 0, 0, -5, 0, 0, 0, 5, 5, 0, 0, 0];
  const T_Q = [-20, -10, -10, -5, -5, -10, -10, -20, -10, 0, 0, 0, 0, 0, 0, -10, -10, 0, 5, 5, 5, 5, 0, -10, -5, 0, 5, 5, 5, 5, 0, -5,
    0, 0, 5, 5, 5, 5, 0, -5, -10, 5, 5, 5, 5, 5, 0, -10, -10, 0, 5, 0, 0, 0, 0, -10, -20, -10, -10, -5, -5, -10, -10, -20];
  const T_K = [-30, -40, -40, -50, -50, -40, -40, -30, -30, -40, -40, -50, -50, -40, -40, -30, -30, -40, -40, -50, -50, -40, -40, -30,
    -30, -40, -40, -50, -50, -40, -40, -30, -20, -30, -30, -40, -40, -30, -30, -20, -10, -20, -20, -20, -20, -20, -20, -10,
    20, 20, 0, 0, 0, 0, 20, 20, 20, 30, 10, 0, 0, 10, 30, 20];
  const T_KF = [-50, -40, -30, -20, -20, -30, -40, -50, -30, -20, -10, 0, 0, -10, -20, -30, -30, -10, 20, 30, 30, 20, -10, -30,
    -30, -10, 30, 40, 40, 30, -10, -30, -30, -10, 30, 40, 40, 30, -10, -30, -30, -10, 20, 30, 30, 20, -10, -30,
    -30, -30, 0, 0, 0, 0, -30, -30, -50, -30, -30, -30, -30, -30, -30, -50];
  const MG = [null, T_P, T_N, T_B, T_R, T_Q, T_K], EG = [null, T_PF, T_N, T_B, T_R, T_Q, T_KF];

  /* Échiquier 0x88 : case = rangée * 16 + colonne ; pièces blanches > 0, noires < 0 */
  const bd = new Int8Array(128);
  let cote = 1, roq = 0, ep = -1, demi = 0, rw = 4, rb = 0x74, h1 = 0, h2 = 0;
  const MASQUE = new Int8Array(128).fill(15);
  MASQUE[0x00] = 13; MASQUE[0x04] = 12; MASQUE[0x07] = 14; MASQUE[0x70] = 7; MASQUE[0x74] = 3; MASQUE[0x77] = 11;

  let graine = 0x2545f491;
  const alea = () => { graine ^= graine << 13; graine ^= graine >>> 17; graine ^= graine << 5; return graine | 0; };
  const Z1 = new Int32Array(13 * 128), Z2 = new Int32Array(13 * 128), ZR1 = new Int32Array(16), ZR2 = new Int32Array(16), ZE1 = new Int32Array(8), ZE2 = new Int32Array(8);
  for (let i = 0; i < Z1.length; i++) { Z1[i] = alea(); Z2[i] = alea(); }
  for (let i = 0; i < 16; i++) { ZR1[i] = alea(); ZR2[i] = alea(); }
  for (let i = 0; i < 8; i++) { ZE1[i] = alea(); ZE2[i] = alea(); }
  const ZT1 = alea(), ZT2 = alea();

  /* Piles : annulation des coups et positions déjà vues (répétitions) */
  const PILE = 1200;
  const uCap = new Int8Array(PILE), uRoq = new Int8Array(PILE), uEp = new Int16Array(PILE), uDemi = new Int16Array(PILE), uH1 = new Int32Array(PILE), uH2 = new Int32Array(PILE);
  const hist1 = new Int32Array(PILE), hist2 = new Int32Array(PILE);
  let sp = 0, nh = 0;

  function hacher() {
    h1 = 0; h2 = 0;
    for (let sq = 0; sq < 128; sq++) {
      if (sq & 0x88) { sq += 7; continue; }
      const p = bd[sq];
      if (p) { h1 ^= Z1[(p + 6) * 128 + sq]; h2 ^= Z2[(p + 6) * 128 + sq]; }
    }
    h1 ^= ZR1[roq]; h2 ^= ZR2[roq];
    if (ep >= 0) { h1 ^= ZE1[ep & 7]; h2 ^= ZE2[ep & 7]; }
    if (cote < 0) { h1 ^= ZT1; h2 ^= ZT2; }
  }
  function charger(pos) {
    bd.fill(0);
    for (let s = 0; s < 64; s++) {
      const c = pos.b[s];
      if (!c) continue;
      const t = LETTRE[c.toLowerCase()], sq = (s >> 3) * 16 + (s & 7);
      bd[sq] = c === c.toUpperCase() ? t : -t;
      if (c === "K") rw = sq; else if (c === "k") rb = sq;
    }
    cote = pos.trait === "w" ? 1 : -1;
    const r = pos.roques || "";
    roq = (r.includes("K") ? 1 : 0) | (r.includes("Q") ? 2 : 0) | (r.includes("k") ? 4 : 0) | (r.includes("q") ? 8 : 0);
    ep = pos.ep >= 0 ? (pos.ep >> 3) * 16 + (pos.ep & 7) : -1;
    sp = 0;
    hacher();
  }

  /* Coup = de | a << 7 | promotion << 14 | drapeaux << 17 (1 prise, 2 en passant, 4 roque, 8 double pas, 16 promotion) */
  function jouer(m) {
    const de = m & 127, a = (m >> 7) & 127, pr = (m >> 14) & 7, fl = m >>> 17;
    const p = bd[de], cap = fl & 2 ? -cote * PION : bd[a];
    uCap[sp] = cap; uRoq[sp] = roq; uEp[sp] = ep; uDemi[sp] = demi; uH1[sp] = h1; uH2[sp] = h2; sp++;
    hist1[nh] = h1; hist2[nh] = h2; nh++;
    if (ep >= 0) { h1 ^= ZE1[ep & 7]; h2 ^= ZE2[ep & 7]; }
    h1 ^= Z1[(p + 6) * 128 + de]; h2 ^= Z2[(p + 6) * 128 + de];
    if (fl & 2) { const cs = a - 16 * cote; bd[cs] = 0; h1 ^= Z1[(cap + 6) * 128 + cs]; h2 ^= Z2[(cap + 6) * 128 + cs]; }
    else if (cap) { h1 ^= Z1[(cap + 6) * 128 + a]; h2 ^= Z2[(cap + 6) * 128 + a]; }
    const np = pr ? pr * cote : p;
    bd[a] = np; bd[de] = 0;
    h1 ^= Z1[(np + 6) * 128 + a]; h2 ^= Z2[(np + 6) * 128 + a];
    if (p === ROI) rw = a; else if (p === -ROI) rb = a;
    if (fl & 4) {
      const rd = a > de ? de + 3 : de - 4, ra = a > de ? de + 1 : de - 1, t = bd[rd];
      bd[ra] = t; bd[rd] = 0;
      h1 ^= Z1[(t + 6) * 128 + rd] ^ Z1[(t + 6) * 128 + ra]; h2 ^= Z2[(t + 6) * 128 + rd] ^ Z2[(t + 6) * 128 + ra];
    }
    h1 ^= ZR1[roq]; h2 ^= ZR2[roq];
    roq &= MASQUE[de] & MASQUE[a];
    h1 ^= ZR1[roq]; h2 ^= ZR2[roq];
    ep = fl & 8 ? (de + a) >> 1 : -1;
    if (ep >= 0) { h1 ^= ZE1[ep & 7]; h2 ^= ZE2[ep & 7]; }
    demi = p === PION || p === -PION || cap ? 0 : demi + 1;
    cote = -cote; h1 ^= ZT1; h2 ^= ZT2;
  }
  function dejouer(m) {
    const de = m & 127, a = (m >> 7) & 127, pr = (m >> 14) & 7, fl = m >>> 17;
    sp--; nh--;
    cote = -cote;
    const p = pr ? PION * cote : bd[a];
    bd[de] = p; bd[a] = 0;
    const cap = uCap[sp];
    if (fl & 2) bd[a - 16 * cote] = cap; else bd[a] = cap;
    if (p === ROI) rw = de; else if (p === -ROI) rb = de;
    if (fl & 4) { const rd = a > de ? de + 3 : de - 4, ra = a > de ? de + 1 : de - 1; bd[rd] = bd[ra]; bd[ra] = 0; }
    roq = uRoq[sp]; ep = uEp[sp]; demi = uDemi[sp]; h1 = uH1[sp]; h2 = uH2[sp];
  }
  function jouerNul() {
    uEp[sp] = ep; uDemi[sp] = demi; uH1[sp] = h1; uH2[sp] = h2; sp++;
    if (ep >= 0) { h1 ^= ZE1[ep & 7]; h2 ^= ZE2[ep & 7]; }
    ep = -1; demi = 0; cote = -cote; h1 ^= ZT1; h2 ^= ZT2;
  }
  function dejouerNul() { sp--; cote = -cote; ep = uEp[sp]; demi = uDemi[sp]; h1 = uH1[sp]; h2 = uH2[sp]; }

  function attaque(sq, par) {
    if (par > 0) {
      if (!((sq - 15) & 0x88) && bd[sq - 15] === PION) return true;
      if (!((sq - 17) & 0x88) && bd[sq - 17] === PION) return true;
    } else {
      if (!((sq + 15) & 0x88) && bd[sq + 15] === -PION) return true;
      if (!((sq + 17) & 0x88) && bd[sq + 17] === -PION) return true;
    }
    const cav = CAV * par, roi = ROI * par, fou = FOU * par, tour = TOUR * par, dame = DAME * par;
    for (let i = 0; i < 8; i++) { const t = sq + D_CAV[i]; if (!(t & 0x88) && bd[t] === cav) return true; }
    for (let i = 0; i < 8; i++) { const t = sq + D_ROI[i]; if (!(t & 0x88) && bd[t] === roi) return true; }
    for (let i = 0; i < 4; i++) {
      const d = D_FOU[i];
      let t = sq + d;
      while (!(t & 0x88)) { const x = bd[t]; if (x) { if (x === fou || x === dame) return true; break; } t += d; }
    }
    for (let i = 0; i < 4; i++) {
      const d = D_TOUR[i];
      let t = sq + d;
      while (!(t & 0x88)) { const x = bd[t]; if (x) { if (x === tour || x === dame) return true; break; } t += d; }
    }
    return false;
  }
  const enEchec = () => attaque(cote > 0 ? rw : rb, -cote);
  /* Après jouer() : le camp qui vient de jouer a-t-il laissé son roi en prise ? */
  const illegal = () => attaque(cote > 0 ? rb : rw, cote);

  function generer(L, n, prises) {
    const c = cote;
    for (let sq = 0; sq < 128; sq++) {
      if (sq & 0x88) { sq += 7; continue; }
      const p = bd[sq];
      if (!p || (p > 0) !== (c > 0)) continue;
      const t = p > 0 ? p : -p;
      if (t === PION) {
        const av = sq + 16 * c, promo = c > 0 ? 7 : 0;
        if (!(av & 0x88) && !bd[av]) {
          if ((av >> 4) === promo) { for (let pr = DAME; pr >= CAV; pr--) L[n++] = sq | (av << 7) | (pr << 14) | (16 << 17); }
          else if (!prises) {
            L[n++] = sq | (av << 7);
            const av2 = av + 16 * c;
            if ((sq >> 4) === (c > 0 ? 1 : 6) && !bd[av2]) L[n++] = sq | (av2 << 7) | (8 << 17);
          }
        }
        for (let k = 0; k < 2; k++) {
          const t2 = sq + (k ? 17 : 15) * c;
          if (t2 & 0x88) continue;
          const x = bd[t2];
          if (x && (x > 0) !== (c > 0)) {
            if ((t2 >> 4) === promo) { for (let pr = DAME; pr >= CAV; pr--) L[n++] = sq | (t2 << 7) | (pr << 14) | (17 << 17); }
            else L[n++] = sq | (t2 << 7) | (1 << 17);
          } else if (t2 === ep) L[n++] = sq | (t2 << 7) | (3 << 17);
        }
      } else if (t === CAV || t === ROI) {
        const D = t === CAV ? D_CAV : D_ROI;
        for (let i = 0; i < 8; i++) {
          const t2 = sq + D[i];
          if (t2 & 0x88) continue;
          const x = bd[t2];
          if (!x) { if (!prises) L[n++] = sq | (t2 << 7); }
          else if ((x > 0) !== (c > 0)) L[n++] = sq | (t2 << 7) | (1 << 17);
        }
        if (t === ROI && !prises) {
          if (c > 0 && sq === 0x04) {
            if ((roq & 1) && !bd[5] && !bd[6] && bd[7] === TOUR && !attaque(4, -1) && !attaque(5, -1) && !attaque(6, -1)) L[n++] = 4 | (6 << 7) | (4 << 17);
            if ((roq & 2) && !bd[3] && !bd[2] && !bd[1] && bd[0] === TOUR && !attaque(4, -1) && !attaque(3, -1) && !attaque(2, -1)) L[n++] = 4 | (2 << 7) | (4 << 17);
          } else if (c < 0 && sq === 0x74) {
            if ((roq & 4) && !bd[0x75] && !bd[0x76] && bd[0x77] === -TOUR && !attaque(0x74, 1) && !attaque(0x75, 1) && !attaque(0x76, 1)) L[n++] = 0x74 | (0x76 << 7) | (4 << 17);
            if ((roq & 8) && !bd[0x73] && !bd[0x72] && !bd[0x71] && bd[0x70] === -TOUR && !attaque(0x74, 1) && !attaque(0x73, 1) && !attaque(0x72, 1)) L[n++] = 0x74 | (0x72 << 7) | (4 << 17);
          }
        }
      } else {
        const D = t === FOU ? D_FOU : t === TOUR ? D_TOUR : D_ROI, nd = t === DAME ? 8 : 4;
        for (let i = 0; i < nd; i++) {
          const d = D[i];
          let t2 = sq + d;
          while (!(t2 & 0x88)) {
            const x = bd[t2];
            if (!x) { if (!prises) L[n++] = sq | (t2 << 7); }
            else { if ((x > 0) !== (c > 0)) L[n++] = sq | (t2 << 7) | (1 << 17); break; }
            t2 += d;
          }
        }
      }
    }
    return n;
  }

  /* Évaluation (centipions, du point de vue du camp au trait) */
  const maxN = new Int8Array(8), minB = new Int8Array(8), sqPB = new Int16Array(16), sqPN = new Int16Array(16);
  function evaluer() {
    let mg = 0, eg = 0, phase = 0, fB = 0, fN = 0, nPB = 0, nPN = 0, matB = 0, matN = 0, lourdes = 0, mineurs = 0;
    for (let f = 0; f < 8; f++) { maxN[f] = -1; minB[f] = 8; }
    for (let sq = 0; sq < 128; sq++) {
      if (sq & 0x88) { sq += 7; continue; }
      const p = bd[sq];
      if (!p) continue;
      const f = sq & 7, r = sq >> 4;
      if (p > 0) {
        const i = (7 - r) * 8 + f;
        mg += VAL[p] + MG[p][i]; eg += VAL[p] + EG[p][i];
        if (p === PION) { if (nPB < 16) sqPB[nPB++] = sq; if (r < minB[f]) minB[f] = r; }
        else if (p !== ROI) { matB += VAL[p]; phase += PHASE[p]; if (p === FOU) fB++; if (p >= TOUR) lourdes++; else mineurs++; }
      } else {
        const t = -p, i = r * 8 + f;
        mg -= VAL[t] + MG[t][i]; eg -= VAL[t] + EG[t][i];
        if (t === PION) { if (nPN < 16) sqPN[nPN++] = sq; if (r > maxN[f]) maxN[f] = r; }
        else if (t !== ROI) { matN += VAL[t]; phase += PHASE[t]; if (t === FOU) fN++; if (t >= TOUR) lourdes++; else mineurs++; }
      }
    }
    if (!nPB && !nPN && !lourdes && mineurs <= 1) return 0;
    for (let k = 0; k < nPB; k++) {
      const sq = sqPB[k], f = sq & 7, r = sq >> 4;
      let passe = true;
      for (let g = f > 0 ? f - 1 : 0; g <= (f < 7 ? f + 1 : 7); g++) if (maxN[g] > r) { passe = false; break; }
      if (passe) { mg += PASSE[r] >> 1; eg += PASSE[r]; }
    }
    for (let k = 0; k < nPN; k++) {
      const sq = sqPN[k], f = sq & 7, r = sq >> 4;
      let passe = true;
      for (let g = f > 0 ? f - 1 : 0; g <= (f < 7 ? f + 1 : 7); g++) if (minB[g] < r) { passe = false; break; }
      if (passe) { mg -= PASSE[7 - r] >> 1; eg -= PASSE[7 - r]; }
    }
    if (fB >= 2) { mg += 30; eg += 50; }
    if (fN >= 2) { mg -= 30; eg -= 50; }
    if (phase > 24) phase = 24;
    let s = ((mg * phase + eg * (24 - phase)) / 24) | 0;
    if (!nPN && matN === 0 && matB >= 400) s += mopup(rb, rw);
    else if (!nPB && matB === 0 && matN >= 400) s -= mopup(rw, rb);
    return (cote > 0 ? s : -s) + 10;
  }
  /* Roi seul : le pousser vers le bord et en approcher son propre roi */
  function mopup(perdant, gagnant) {
    const fp = perdant & 7, rp = perdant >> 4, fg = gagnant & 7, rg = gagnant >> 4;
    return 10 * (Math.max(3 - fp, fp - 4) + Math.max(3 - rp, rp - 4)) + 4 * (14 - Math.abs(fp - fg) - Math.abs(rp - rg));
  }
  function piecesLegeres(c) {
    for (let sq = 0; sq < 128; sq++) {
      if (sq & 0x88) { sq += 7; continue; }
      const p = bd[sq] * c;
      if (p > PION && p < ROI) return true;
    }
    return false;
  }
  function repetition() {
    const lim = Math.max(0, nh - demi);
    for (let i = nh - 2; i >= lim; i -= 2) if (hist1[i] === h1 && hist2[i] === h2) return true;
    return false;
  }

  /* Table de transposition (allouée au premier usage) */
  const TT_N = 1 << 19, TT_M = TT_N - 1;
  let tK1, tK2, tC, tS, tP, tF;
  function allouer() {
    if (tK1) return;
    tK1 = new Int32Array(TT_N); tK2 = new Int32Array(TT_N); tC = new Int32Array(TT_N); tS = new Int16Array(TT_N); tP = new Int8Array(TT_N); tF = new Int8Array(TT_N);
  }
  const PLY = 128;
  const L = new Int32Array((PLY + 2) * 256), NOTE = new Int32Array((PLY + 2) * 256);
  const killer1 = new Int32Array(PLY + 2), killer2 = new Int32Array(PLY + 2), histo = new Int32Array(128 * 128);
  let noeuds = 0, finTemps = 0, stop = false, arretPermis = false, racineCoup = 0;
  /* Coups interdits à la racine (pour chercher le 2e, le 3e meilleur coup) et dernier coup trouvé */
  let exclus = null, dernierM = 0;

  function noter(base, n, tt, ply) {
    for (let i = base; i < n; i++) {
      const m = L[i];
      if (m === tt) { NOTE[i] = 3000000; continue; }
      const fl = m >>> 17, de = m & 127, a = (m >> 7) & 127;
      if (fl & 1) { const v = fl & 2 ? PION : Math.abs(bd[a]); NOTE[i] = 2000000 + v * 100 - Math.abs(bd[de]) + (fl & 16 ? ((m >> 14) & 7) * 1000 : 0); }
      else if (fl & 16) NOTE[i] = 1900000 + ((m >> 14) & 7);
      else if (m === killer1[ply]) NOTE[i] = 1800000;
      else if (m === killer2[ply]) NOTE[i] = 1790000;
      else NOTE[i] = histo[de * 128 + a];
    }
  }
  function prendre(i, n) {
    let b = i;
    for (let j = i + 1; j < n; j++) if (NOTE[j] > NOTE[b]) b = j;
    if (b !== i) { const t = L[i]; L[i] = L[b]; L[b] = t; const u = NOTE[i]; NOTE[i] = NOTE[b]; NOTE[b] = u; }
    return L[i];
  }
  function temps() { if ((++noeuds & 1023) === 0 && arretPermis && Date.now() > finTemps) stop = true; }

  function quies(alpha, beta, ply) {
    temps();
    if (stop) return 0;
    if (ply >= PLY) return evaluer();
    const ech = enEchec();
    let meilleur;
    if (!ech) {
      const sp0 = evaluer();
      if (sp0 >= beta) return sp0;
      if (sp0 > alpha) alpha = sp0;
      meilleur = sp0;
    } else meilleur = -MAT + ply;
    const base = ply * 256, n = generer(L, base, !ech);
    noter(base, n, 0, ply);
    let legaux = 0;
    for (let i = base; i < n; i++) {
      const m = prendre(i, n);
      jouer(m);
      if (illegal()) { dejouer(m); continue; }
      legaux++;
      const s = -quies(-beta, -alpha, ply + 1);
      dejouer(m);
      if (stop) return 0;
      if (s > meilleur) { meilleur = s; if (s > alpha) { alpha = s; if (s >= beta) break; } }
    }
    if (ech && !legaux) return -MAT + ply;
    return meilleur;
  }

  function cherche(prof, alpha, beta, ply, nulOk) {
    temps();
    if (stop) return 0;
    const ech = enEchec();
    if (ech) prof++;
    if (ply > 0) {
      if (demi >= 100 || repetition()) return 0;
      const a2 = alpha > -MAT + ply ? alpha : -MAT + ply, b2 = beta < MAT - ply - 1 ? beta : MAT - ply - 1;
      if (a2 >= b2) return a2;
    }
    if (prof <= 0) return quies(alpha, beta, ply);
    if (ply >= PLY) return evaluer();
    const idx = h1 & TT_M;
    let tt = 0;
    if (tK1[idx] === h1 && tK2[idx] === h2) {
      tt = tC[idx];
      if (ply > 0 && tP[idx] >= prof) {
        let s = tS[idx];
        if (s > MAT - 1000) s -= ply; else if (s < -MAT + 1000) s += ply;
        const f = tF[idx];
        if (f === EXACT || (f === BAS && s >= beta) || (f === HAUT && s <= alpha)) return s;
      }
    }
    if (nulOk && !ech && prof >= 3 && ply > 0 && beta < MAT - 1000 && piecesLegeres(cote)) {
      jouerNul();
      const s = -cherche(prof - 1 - (prof > 6 ? 3 : 2), -beta, -beta + 1, ply + 1, false);
      dejouerNul();
      if (stop) return 0;
      if (s >= beta) return s >= MAT - 1000 ? beta : s;
    }
    const base = ply * 256, n = generer(L, base, false);
    noter(base, n, tt, ply);
    let meilleur = -MAT - 1, coup = 0, legaux = 0;
    const alpha0 = alpha;
    for (let i = base; i < n; i++) {
      const m = prendre(i, n);
      if (ply === 0 && exclus && exclus.has(m)) continue;
      jouer(m);
      if (illegal()) { dejouer(m); continue; }
      legaux++;
      const calme = !((m >>> 17) & 17), donne = enEchec();
      let s;
      if (legaux === 1) s = -cherche(prof - 1, -beta, -alpha, ply + 1, true);
      else {
        const red = prof >= 3 && legaux > 3 && calme && !ech && !donne ? (legaux > 8 ? 2 : 1) : 0;
        s = -cherche(prof - 1 - red, -alpha - 1, -alpha, ply + 1, true);
        if (s > alpha && !stop && (red || s < beta)) s = -cherche(prof - 1, -beta, -alpha, ply + 1, true);
      }
      dejouer(m);
      if (stop) return 0;
      if (s > meilleur) {
        meilleur = s; coup = m;
        if (ply === 0) racineCoup = m;
        if (s > alpha) {
          alpha = s;
          if (s >= beta) {
            if (calme) {
              if (killer1[ply] !== m) { killer2[ply] = killer1[ply]; killer1[ply] = m; }
              const k = (m & 127) * 128 + ((m >> 7) & 127);
              histo[k] = Math.min(histo[k] + prof * prof, 1000000);
            }
            break;
          }
        }
      }
    }
    if (!legaux) return ech ? -MAT + ply : 0;
    /* Racine avec des coups exclus (IA.options) : ce score n'est pas celui de la position, on ne le garde pas en mémoire */
    if (ply === 0 && exclus) return meilleur;
    let st = meilleur;
    if (st > MAT - 1000) st += ply; else if (st < -MAT + 1000) st -= ply;
    tK1[idx] = h1; tK2[idx] = h2; tC[idx] = coup; tS[idx] = st; tP[idx] = prof > 127 ? 127 : prof;
    tF[idx] = meilleur <= alpha0 ? HAUT : meilleur >= beta ? BAS : EXACT;
    return meilleur;
  }

  function coupsLegaux() {
    const base = (PLY + 1) * 256, n = generer(L, base, false), out = [];
    for (let i = base; i < n; i++) { const m = L[i]; jouer(m); if (!illegal()) out.push(m); dejouer(m); }
    return out;
  }
  function versMoteur(m) {
    const de = m & 127, a = (m >> 7) & 127, pr = (m >> 14) & 7;
    const r = { de: (de >> 4) * 8 + (de & 7), a: (a >> 4) * 8 + (a & 7) };
    if (pr) r.promo = "  NBRQ"[pr];
    return r;
  }
  function lirePV(m0) {
    const pv = [], joues = [];
    let m = m0;
    while (m && pv.length < 12) {
      const ok = coupsLegaux().includes(m);
      if (!ok) break;
      pv.push(m); jouer(m); joues.push(m);
      if (repetition()) break;
      const idx = h1 & TT_M;
      m = tK1[idx] === h1 && tK2[idx] === h2 ? tC[idx] : 0;
    }
    for (let i = joues.length - 1; i >= 0; i--) dejouer(joues[i]);
    return pv;
  }
  function preparer(o) {
    allouer();
    nh = 0;
    for (const p of o.historique || []) { if (nh >= PILE - 300) break; charger(p); hist1[nh] = h1; hist2[nh] = h2; nh++; }
    charger(o.pos);
    demi = o.demi || 0;
  }

  /* Meilleur coup en temps limité : { coup, score (pour le camp au trait), prof, pv, noeuds, ms } */
  function chercher(o) {
    preparer(o);
    const t0 = Date.now(), budget = o.temps || 1000;
    finTemps = t0 + budget; stop = false; noeuds = 0;
    killer1.fill(0); killer2.fill(0);
    for (let i = 0; i < histo.length; i++) histo[i] >>= 3;
    const legal = coupsLegaux(), permis = exclus ? legal.filter((x) => !exclus.has(x)) : legal;
    if (!permis.length) return { coup: null, score: enEchec() ? -MAT : 0, prof: 0, pv: [], noeuds: 0, ms: 0 };
    let res = null;
    for (let p = 1; p <= (o.profondeur || 64); p++) {
      arretPermis = p > 1; racineCoup = 0;
      const s = cherche(p, -MAT - 1, MAT + 1, 0, false);
      if (stop) break;
      if (racineCoup) res = { m: racineCoup, score: s, prof: p };
      if ((Math.abs(s) >= MAT - 200 || permis.length === 1) && p >= 4) break;
      if (Date.now() - t0 > budget * 0.5) break;
    }
    if (!res) res = { m: permis[0], score: 0, prof: 0 };
    dernierM = res.m;
    return { coup: versMoteur(res.m), score: res.score, prof: res.prof, pv: lirePV(res.m).map(versMoteur), noeuds, ms: Date.now() - t0 };
  }
  /* Les n meilleurs coups, chacun cherché sans les précédents (temps par coup) : { options: [{ coup, score, prof, pv }] } */
  function options(o) {
    const n = Math.max(1, Math.min(5, o.n || 3)), out = [], pris = [];
    preparer(o);
    const total = coupsLegaux().length;
    try {
      for (let k = 0; k < n && k < total; k++) {
        exclus = pris.length ? new Set(pris) : null;
        const r = chercher(Object.assign({}, o, { temps: o.temps || 450 }));
        if (!r.coup) break;
        out.push(r);
        pris.push(dernierM);
      }
    } finally { exclus = null; }
    return { options: out };
  }
  /* Adversaire plus faible : chaque coup noté à faible profondeur, puis tirage d'autant plus libre que le niveau est bas */
  function jouerNiveau(o) {
    preparer(o);
    const cfg = o.niveau === "facile" ? { prof: 1, T: 110, gaffe: 0.18 } : { prof: 3, T: 20, gaffe: 0.05 };
    finTemps = Date.now() + 8000; stop = false; arretPermis = false; noeuds = 0;
    const legal = coupsLegaux();
    if (!legal.length) return { coup: null, score: 0 };
    const notes = legal.map((m) => { jouer(m); const s = -cherche(cfg.prof - 1, -MAT - 1, MAT + 1, 1, true); dejouer(m); return s; });
    const best = Math.max(...notes);
    let k = notes.indexOf(best);
    if (best < MAT - 1000) {
      const T = Math.random() < cfg.gaffe ? 450 : cfg.T;
      const w = notes.map((s) => Math.exp((s - best) / T)), tot = w.reduce((x, y) => x + y, 0);
      let r = Math.random() * tot;
      for (k = 0; k < w.length - 1; k++) { r -= w[k]; if (r <= 0) break; }
    }
    return { coup: versMoteur(legal[k]), score: notes[k], prof: cfg.prof, pv: [], noeuds };
  }
  function perft(pos, prof) {
    preparer({ pos });
    const rec = (p, ply) => {
      if (p === 0) return 1;
      const base = ply * 256, n = generer(L, base, false);
      let t = 0;
      for (let i = base; i < n; i++) { const m = L[i]; jouer(m); if (!illegal()) t += rec(p - 1, ply + 1); dejouer(m); }
      return t;
    };
    return rec(prof, 0);
  }

  const IA = { chercher, jouerNiveau, options, perft, MAT };
  racine.IA = IA;
  if (typeof module !== "undefined" && module.exports) module.exports = IA;
  if (typeof importScripts === "function" && typeof window === "undefined") {
    racine.onmessage = (e) => {
      const d = e.data;
      let r;
      try { r = d.type === "ping" ? { pret: true } : d.type === "niveau" ? jouerNiveau(d) : d.type === "options" ? options(d) : chercher(d); } catch (err) { r = { erreur: String(err && err.message || err) }; }
      r.id = d.id;
      racine.postMessage(r);
    };
  }
})(typeof self !== "undefined" ? self : typeof globalThis !== "undefined" ? globalThis : this);
