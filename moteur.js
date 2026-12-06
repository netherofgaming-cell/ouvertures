/* Règles des échecs pour l'entraîneur d'ouvertures : position, coups légaux, notation (SAN anglaise en entrée, française à l'affichage).
   Case = rangée * 8 + colonne (a1 = 0, h8 = 63). Pièces : PNBRQK blanches, pnbrqk noires. */
(function (racine) {
  "use strict";
  const COL = "abcdefgh";
  const CAV = [[1, 2], [2, 1], [2, -1], [1, -2], [-1, -2], [-2, -1], [-2, 1], [-1, 2]];
  const ROI = [[1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0], [-1, -1], [0, -1], [1, -1]];
  const DIAG = [[1, 1], [1, -1], [-1, 1], [-1, -1]];
  const DROIT = [[1, 0], [-1, 0], [0, 1], [0, -1]];
  const cs = (f, r) => r * 8 + f, F = (s) => s & 7, R = (s) => s >> 3;
  const dedans = (f, r) => f >= 0 && f < 8 && r >= 0 && r < 8;
  const blanc = (p) => p === p.toUpperCase();
  const nomCase = (s) => COL[F(s)] + (R(s) + 1);
  const caseDe = (n) => cs(COL.indexOf(n[0]), Number(n[1]) - 1);

  function depart() {
    const b = Array(64).fill(null), l = "RNBQKBNR";
    for (let f = 0; f < 8; f++) { b[cs(f, 0)] = l[f]; b[cs(f, 1)] = "P"; b[cs(f, 6)] = "p"; b[cs(f, 7)] = l[f].toLowerCase(); }
    return { b, trait: "w", roques: "KQkq", ep: -1 };
  }

  function attaquee(b, s, parBlanc) {
    const f = F(s), r = R(s), est = (p, t) => p && blanc(p) === parBlanc && p.toUpperCase() === t;
    for (const [a, c] of CAV) if (dedans(f + a, r + c) && est(b[cs(f + a, r + c)], "N")) return true;
    for (const [a, c] of ROI) if (dedans(f + a, r + c) && est(b[cs(f + a, r + c)], "K")) return true;
    const rp = r + (parBlanc ? -1 : 1);
    for (const a of [-1, 1]) if (dedans(f + a, rp) && est(b[cs(f + a, rp)], "P")) return true;
    for (const [dirs, types] of [[DIAG, "BQ"], [DROIT, "RQ"]])
      for (const [a, c] of dirs) {
        let ff = f + a, rr = r + c;
        while (dedans(ff, rr)) {
          const p = b[cs(ff, rr)];
          if (p) { if (blanc(p) === parBlanc && types.includes(p.toUpperCase())) return true; break; }
          ff += a; rr += c;
        }
      }
    return false;
  }
  const enEchec = (pos, campBlanc) => { const k = pos.b.indexOf(campBlanc ? "K" : "k"); return k >= 0 && attaquee(pos.b, k, !campBlanc); };

  function pseudo(pos) {
    const b = pos.b, w = pos.trait === "w", out = [];
    const ajoute = (de, a, extra) => out.push(Object.assign({ de, a, piece: b[de], prise: b[a] }, extra));
    for (let s = 0; s < 64; s++) {
      const p = b[s];
      if (!p || blanc(p) !== w) continue;
      const t = p.toUpperCase(), f = F(s), r = R(s);
      if (t === "P") {
        const d = w ? 1 : -1, fin = w ? 7 : 0, init = w ? 1 : 6;
        const pousse = (a, extra) => { if (R(a) === fin) for (const q of "QRBN") ajoute(s, a, Object.assign({ promo: q }, extra)); else ajoute(s, a, extra); };
        if (dedans(f, r + d) && !b[cs(f, r + d)]) {
          pousse(cs(f, r + d));
          if (r === init && !b[cs(f, r + 2 * d)]) ajoute(s, cs(f, r + 2 * d), { double: true });
        }
        for (const a of [-1, 1]) {
          if (!dedans(f + a, r + d)) continue;
          const c = cs(f + a, r + d);
          if (b[c] && blanc(b[c]) !== w) pousse(c);
          else if (c === pos.ep) ajoute(s, c, { enPassant: true, prise: w ? "p" : "P" });
        }
      } else if (t === "N" || t === "K") {
        for (const [a, c] of t === "N" ? CAV : ROI) {
          if (!dedans(f + a, r + c)) continue;
          const d = cs(f + a, r + c);
          if (!b[d] || blanc(b[d]) !== w) ajoute(s, d);
        }
        if (t === "K" && s === (w ? 4 : 60) && !attaquee(b, s, !w)) {
          const rg = w ? 0 : 7, K = w ? "K" : "k", Q = w ? "Q" : "q";
          if (pos.roques.includes(K) && !b[cs(5, rg)] && !b[cs(6, rg)] && b[cs(7, rg)] === (w ? "R" : "r") && !attaquee(b, cs(5, rg), !w) && !attaquee(b, cs(6, rg), !w)) ajoute(s, cs(6, rg), { roque: "K" });
          if (pos.roques.includes(Q) && !b[cs(3, rg)] && !b[cs(2, rg)] && !b[cs(1, rg)] && b[cs(0, rg)] === (w ? "R" : "r") && !attaquee(b, cs(3, rg), !w) && !attaquee(b, cs(2, rg), !w)) ajoute(s, cs(2, rg), { roque: "Q" });
        }
      } else {
        const dirs = t === "B" ? DIAG : t === "R" ? DROIT : DIAG.concat(DROIT);
        for (const [a, c] of dirs) {
          let ff = f + a, rr = r + c;
          while (dedans(ff, rr)) {
            const d = cs(ff, rr);
            if (b[d]) { if (blanc(b[d]) !== w) ajoute(s, d); break; }
            ajoute(s, d);
            ff += a; rr += c;
          }
        }
      }
    }
    return out;
  }

  function jouer(pos, m) {
    const b = pos.b.slice(), w = pos.trait === "w";
    b[m.a] = m.promo ? (w ? m.promo : m.promo.toLowerCase()) : b[m.de];
    b[m.de] = null;
    if (m.enPassant) b[cs(F(m.a), R(m.de))] = null;
    if (m.roque) { const rg = w ? 0 : 7; if (m.roque === "K") { b[cs(5, rg)] = b[cs(7, rg)]; b[cs(7, rg)] = null; } else { b[cs(3, rg)] = b[cs(0, rg)]; b[cs(0, rg)] = null; } }
    let ro = pos.roques;
    const perd = (c) => { ro = ro.replace(c, ""); };
    if (m.piece === "K") { perd("K"); perd("Q"); }
    if (m.piece === "k") { perd("k"); perd("q"); }
    for (const [s, c] of [[0, "Q"], [7, "K"], [56, "q"], [63, "k"]]) if (m.de === s || m.a === s) perd(c);
    return { b, trait: w ? "b" : "w", roques: ro, ep: m.double ? (m.de + m.a) / 2 : -1 };
  }

  const legaux = (pos) => pseudo(pos).filter((m) => !enEchec(jouer(pos, m), pos.trait === "w"));

  function san(pos, m) {
    let t;
    if (m.roque) t = m.roque === "K" ? "O-O" : "O-O-O";
    else {
      const type = m.piece.toUpperCase();
      if (type === "P") t = (m.prise ? COL[F(m.de)] + "x" : "") + nomCase(m.a) + (m.promo ? "=" + m.promo : "");
      else {
        const rivaux = legaux(pos).filter((x) => x.a === m.a && x.de !== m.de && x.piece === m.piece);
        let dis = "";
        if (rivaux.length) {
          if (!rivaux.some((x) => F(x.de) === F(m.de))) dis = COL[F(m.de)];
          else if (!rivaux.some((x) => R(x.de) === R(m.de))) dis = String(R(m.de) + 1);
          else dis = nomCase(m.de);
        }
        t = type + dis + (m.prise ? "x" : "") + nomCase(m.a);
      }
    }
    const apres = jouer(pos, m);
    if (enEchec(apres, apres.trait === "w")) t += legaux(apres).length ? "+" : "#";
    return t;
  }

  const nu = (t) => t.replace(/[+#!?]/g, "").replace(/0/g, "O");
  function depuisSan(pos, texte) {
    const cible = nu(texte), m = legaux(pos).find((x) => nu(san(pos, x)) === cible);
    if (!m) throw new Error("Coup impossible ici : " + texte);
    return m;
  }
  /* Même chose, beaucoup plus vite : on lit le coup (pièce, case d'arrivée, précision) au lieu d'écrire la notation de chaque coup légal */
  function depuisSanVite(pos, texte) {
    const t = nu(texte);
    let cand;
    if (t === "O-O" || t === "O-O-O") cand = pseudo(pos).filter((x) => x.roque === (t === "O-O" ? "K" : "Q"));
    else {
      const mm = /^([KQRBN])?([a-h])?([1-8])?x?([a-h][1-8])(?:=?([QRBN]))?$/.exec(t);
      if (!mm) return depuisSan(pos, texte);
      const type = mm[1] || "P", a = caseDe(mm[4]);
      cand = pseudo(pos).filter((x) => x.a === a && x.piece.toUpperCase() === type && (!mm[2] || COL[F(x.de)] === mm[2]) && (!mm[3] || String(R(x.de) + 1) === mm[3]) && (x.promo || "").toUpperCase() === (mm[5] || ""));
    }
    cand = cand.filter((x) => !enEchec(jouer(pos, x), pos.trait === "w"));
    return cand.length === 1 ? cand[0] : depuisSan(pos, texte);
  }

  /* Notation française : R roi, D dame, T tour, F fou, C cavalier. */
  const FR = { K: "R", Q: "D", R: "T", B: "F", N: "C" };
  const fr = (t) => t.replace(/^[KQRBN]/, (c) => FR[c]).replace(/=([QRBN])/, (_, c) => "=" + FR[c]);

  /* Clé de position (pour vérifier qu'un répertoire n'a qu'un coup par position). */
  const cle = (pos) => pos.b.map((p) => p || ".").join("") + pos.trait + pos.roques + pos.ep;

  /* Notation parlée (pour la voix) : « Cbd2 » → « cavalier b en d 2 », « exd5 » → « e prend d 5 ». */
  const ORAL = { R: "roi", D: "dame", T: "tour", F: "fou", C: "cavalier" };
  const caseOrale = (c) => c[0] + " " + c[1];
  function coupOral(t) {
    let suf = "";
    if (t.endsWith("#")) { suf = ", échec et mat"; t = t.slice(0, -1); } else if (t.endsWith("+")) { suf = ", échec"; t = t.slice(0, -1); }
    if (t === "O-O-O") return "grand roque" + suf;
    if (t === "O-O") return "petit roque" + suf;
    const m = /^([RDTFC])?([a-h])?([1-8])?(x)?([a-h][1-8])(?:=([DTFC]))?$/.exec(t);
    if (!m) return t + suf;
    const [, p, cf, cr, x, a, pr] = m, dis = (cf || "") + (cr || "");
    let s = p ? ORAL[p] + (dis ? " " + dis : "") + (x ? " prend " : dis ? " en " : " ") + caseOrale(a) : (x ? cf + " prend " : "") + caseOrale(a);
    if (pr) s += ", promotion " + ORAL[pr];
    return s + suf;
  }
  /* Un texte entier : numéros de coups retirés, chaque coup écrit comme il se dit. */
  const oral = (t) => t
    .replace(/\b\d+(?:\.|…)(?=[RDTFCa-hO][a-h1-8x-])/g, "")
    .replace(/…/g, "")
    .replace(/\bO-O-O\b/g, "grand roque")
    .replace(/\bO-O\b/g, "petit roque")
    .replace(/\b[RDTFC]?[a-h]?[1-8]?x?[a-h][1-8](?:=[DTFC])?[+#]?(?!\w)/g, (k) => coupOral(k));

  const Echecs = { depart, legaux, jouer, san, depuisSan, depuisSanVite, fr, enEchec, nomCase, caseDe, cle, F, R, coupOral, oral };
  racine.Echecs = Echecs;
  if (typeof module !== "undefined" && module.exports) module.exports = Echecs;
})(typeof globalThis !== "undefined" ? globalThis : this);
