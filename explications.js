/* Explication en français d'un coup d'échecs, vue par le camp qui s'entraîne (« tu »), sans moteur : prises, échanges, menaces,
   fourchettes, clouages, gambits, fianchettos, développement, roque, menaces de mat créées ou parées…
   Partagé par allonger.js (suites des lignes de « Mes ouvertures ») et toutes.html (« Toutes les ouvertures »).
   expliquer(pos, m, prec, camp, i, suiv) : pos = position avant le coup, m = le coup (moteur.js), prec / suiv = coups d'avant et d'après
   (ou null), camp = "w" ou "b" (le camp de l'élève), i = numéro du demi-coup depuis le début (0 = 1er coup des Blancs). */
(function (racine) {
  "use strict";
  const E = racine.Echecs || (typeof require === "function" ? require("./moteur.js") : null);
  const VAL = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 };
  const NOM = { p: "pion", n: "cavalier", b: "fou", r: "tour", q: "dame", k: "roi" };
  const PLUR = { p: "pions", n: "cavaliers", b: "fous", r: "tours", q: "dames", k: "rois" };
  const FEM = { r: true, q: true };
  const typ = (p) => p.toLowerCase();
  const blanc = (p) => p === p.toUpperCase();
  const nc = (s) => E.nomCase(s);
  const F = (s) => s & 7, R = (s) => s >> 3;
  const dans = (f, r) => f >= 0 && f < 8 && r >= 0 && r < 8;
  const CAV = [[1, 2], [2, 1], [2, -1], [1, -2], [-1, -2], [-2, -1], [-2, 1], [-1, 2]];
  const ROI = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]];
  const TOUR = ROI.slice(0, 4), FOU = ROI.slice(4);
  const CENTRE = [27, 28, 35, 36];

  /* Cases attaquées par la pièce posée en s */
  function cibles(b, s) {
    const p = b[s], t = typ(p), w = blanc(p), out = [];
    const pas = (dirs, loin) => {
      for (const [df, dr] of dirs) {
        let f = F(s) + df, r = R(s) + dr;
        while (dans(f, r)) { const c = r * 8 + f; out.push(c); if (!loin || b[c]) break; f += df; r += dr; }
      }
    };
    if (t === "p") { for (const df of [-1, 1]) { const f = F(s) + df, r = R(s) + (w ? 1 : -1); if (dans(f, r)) out.push(r * 8 + f); } }
    else if (t === "n") pas(CAV, false);
    else if (t === "k") pas(ROI, false);
    else { if (t !== "b") pas(TOUR, true); if (t !== "r") pas(FOU, true); }
    return out;
  }
  const attaquants = (b, s, deBlanc) => b.reduce((acc, p, x) => (p && blanc(p) === deBlanc && cibles(b, x).includes(s) ? acc.concat(x) : acc), []);
  /* Pièce attaquée par moins fort qu'elle, ou attaquée et pas défendue */
  function menacee(b, s) {
    const p = b[s];
    if (!p || typ(p) === "k") return false;
    const att = attaquants(b, s, !blanc(p));
    if (!att.length) return false;
    if (!attaquants(b, s, blanc(p)).length) return true;
    return att.some((x) => typ(b[x]) !== "k" && VAL[typ(b[x])] < VAL[typ(p)]);
  }
  const roiDe = (b, w) => b.indexOf(w ? "K" : "k");
  const zoneRoi = (k) => [k].concat(ROI.map(([df, dr]) => [F(k) + df, R(k) + dr]).filter(([f, r]) => dans(f, r)).map(([f, r]) => r * 8 + f));
  const pionsSur = (b, f, w) => [0, 1, 2, 3, 4, 5, 6, 7].filter((r) => b[r * 8 + f] === (w ? "P" : "p"));
  function passe(b, s) {
    const w = blanc(b[s]);
    for (let f = F(s) - 1; f <= F(s) + 1; f++) {
      if (f < 0 || f > 7) continue;
      if (pionsSur(b, f, !w).some((r) => (w ? r > R(s) : r < R(s)))) return false;
    }
    return true;
  }
  /* Case qu'aucun pion adverse ne peut plus attaquer */
  function horsPions(b, s, w) {
    for (const f of [F(s) - 1, F(s) + 1]) {
      if (f < 0 || f > 7) continue;
      if (pionsSur(b, f, !w).some((r) => (w ? r > R(s) : r < R(s)))) return false;
    }
    return true;
  }
  const finale = (b) => b.filter((p) => p && !"KkPp".includes(p)).length <= 4 || (!b.includes("Q") && !b.includes("q") && b.filter((p) => p && !"KkPp".includes(p)).length <= 6);
  const centreDist = (s) => Math.max(Math.abs(F(s) - 3.5), Math.abs(R(s) - 3.5));
  const aile = (f) => (f <= 2 ? "l'aile dame" : f >= 5 ? "l'aile roi" : "le centre");
  const maj = (t) => t.charAt(0).toUpperCase() + t.slice(1);
  /* Clouages faits par la pièce posée en s : [{ x: pièce clouée, y: pièce derrière }] */
  function clouages(b, s) {
    const p = b[s], t = typ(p), w = blanc(p), out = [];
    if (!"brq".includes(t)) return out;
    const dirs = t === "b" ? FOU : t === "r" ? TOUR : ROI;
    for (const [df, dr] of dirs) {
      let f = F(s) + df, r = R(s) + dr, x = -1;
      while (dans(f, r)) {
        const c = r * 8 + f, q = b[c];
        if (q) {
          if (blanc(q) === w) break;
          if (x < 0) { if (typ(q) === "k") break; x = c; }
          else { if (typ(q) === "k" || VAL[typ(q)] > VAL[typ(b[x])]) out.push({ x, y: c }); break; }
        }
        f += df; r += dr;
      }
    }
    return out;
  }
  const mobilite = (b, s) => (b[s] ? cibles(b, s).filter((c) => !b[c] || blanc(b[c]) !== blanc(b[s])).length : 0);

  /* Coup qui mate tout de suite (camp au trait), ou null ; « passer » = l'autre camp rejoue (pour voir une menace) */
  function matEn1(pos) {
    for (const m of E.legaux(pos)) { const a = E.jouer(pos, m); if (E.enEchec(a, a.trait === "w") && !E.legaux(a).length) return m; }
    return null;
  }
  const passer = (pos) => Object.assign({}, pos, { trait: pos.trait === "w" ? "b" : "w", ep: -1 });

  function phraseEval(ev, camp) {
    const s = camp === "w" ? ev : -ev, a = Math.abs(s), c = a < 50 ? 0 : a < 120 ? 1 : a < 300 ? 2 : a < 800 ? 3 : 4;
    const eux = camp === "w" ? "les Noirs" : "les Blancs";
    const T = [null, ["tu as un léger avantage", eux + " ont un léger avantage"], ["tu es mieux", eux + " sont mieux"], ["tu as un gros avantage", eux + " ont un gros avantage"], ["tu as une position gagnante", eux + " ont une position gagnante"]];
    return { c: c * Math.sign(s), txt: c === 0 ? "la position est équilibrée" : T[c][s > 0 ? 0 : 1] };
  }

  /* Une phrase (deux au plus) qui dit ce que fait le coup, vu par le camp de l'élève (« tu ») */
  function expliquer(pos, m, prec, camp, i, suiv) {
    const b = pos.b, np = E.jouer(pos, m), nb = np.b, w = pos.trait === "w", moi = w === (camp === "w");
    const t = typ(m.piece), de = m.de, a = m.a, v = VAL[t];
    const eux = camp === "w" ? "les Noirs" : "les Blancs", Eux = maj(eux), coul = camp === "w" ? ["noir", "noire"] : ["blanc", "blanche"];
    const sa = (tt) => (moi ? (FEM[tt] ? "ta " : "ton ") + NOM[tt] : (FEM[tt] ? "la " : "le ") + NOM[tt] + " " + coul[FEM[tt] ? 1 : 0]);
    const Sa = (tt) => maj(sa(tt));
    /* Pièce de l'autre camp (cible) : « ta dame » si elle est à toi, « la dame » sinon */
    const cel = (tt, s) => (moi ? (FEM[tt] ? "la " : "le ") + NOM[tt] : (FEM[tt] ? "ta " : "ton ") + NOM[tt]) + (s !== undefined ? " " + nc(s) : "");
    const mienne = (tt, s) => (moi ? (FEM[tt] ? "ta " : "ton ") + NOM[tt] : (FEM[tt] ? "la " : "le ") + NOM[tt]) + (s !== undefined ? " " + nc(s) : "");
    const sujet = moi ? "Tu" : Eux, verbe = (tu, ils) => (moi ? tu : ils);
    const leRoi = moi ? "le roi " + coul[0] : "ton roi", leRoque = moi ? "le roque " + coul[0] : "ton roque";
    const echec = E.enEchec(np, !w), mat = echec && !E.legaux(np).length, echecDirect = echec && cibles(nb, a).includes(roiDe(nb, !w));
    const enEchecAvant = E.enEchec(pos, w);
    const ouverture = i < 24;
    const ajout = [];

    if (mat) return moi ? "Échec et mat : tu gagnes la partie !" : "Échec et mat : " + eux + " gagnent la partie.";

    /* Menaces créées par la pièce qui vient de bouger (nouvelles cibles seulement) */
    const avantCibles = new Set(cibles(b, de).filter((s) => b[s]).map((s) => s + b[s]));
    const menaces = t === "k" ? [] : cibles(nb, a).filter((s) => {
      const p = nb[s];
      if (!p || blanc(p) === w || typ(p) === "k" || avantCibles.has(s + p)) return false;
      return VAL[typ(p)] > v || !attaquants(nb, s, !w).length;
    }).sort((x, y) => VAL[typ(nb[y])] - VAL[typ(nb[x])]);
    const ATT = { il: "attaque", tu: "attaques", ils: "attaquent" };
    const texteMenace = (pers) => {
      if (menaces.length >= 2 && typ(nb[menaces[1]]) !== "p") return ATT[pers] + " à la fois " + cel(typ(nb[menaces[0]])) + " et " + cel(typ(nb[menaces[1]])) + " : une fourchette";
      if (menaces.length >= 1) return ATT[pers] + " " + cel(typ(nb[menaces[0]]), menaces[0]);
      return "";
    };
    /* Clouage nouveau, ou pièce attaquée qui défend autre chose (« attaque le cavalier c6, qui défend le pion e5 ») */
    const texteClouage = () => {
      const avant = new Set(b[de] ? clouages(b, de).map((c) => c.x) : []);
      /* Seulement un vrai clouage : roi derrière, pièce derrière qui vaut plus que la nôtre, ou pièce derrière non défendue
         (2.Ff4 « cloue » c7 sur le cavalier b8, défendu par la tour : rien à dire) */
      const vrai = (k) => typ(nb[k.y]) === "k" || VAL[typ(nb[k.y])] > v || !attaquants(nb, k.y, !w).length;
      const c = clouages(nb, a).find((k) => !avant.has(k.x) && typ(nb[k.x]) !== "q" && vrai(k));
      if (!c) return "";
      return "cloue " + cel(typ(nb[c.x]), c.x) + " sur " + cel(typ(nb[c.y]));
    };
    const texteDefenseur = () => {
      for (const sx of cibles(nb, a)) {
        const x = nb[sx];
        if (!x || blanc(x) === w || typ(x) === "k" || avantCibles.has(sx + x)) continue;
        for (const sz of cibles(nb, sx)) {
          const z = nb[sz];
          if (!z || blanc(z) === w || typ(z) === "k" || sz === a) continue;
          const defs = attaquants(nb, sz, !w), atts = attaquants(nb, sz, w);
          if (defs.length === 1 && defs[0] === sx && atts.some((y) => y !== a)) return "attaque " + cel(typ(x), sx) + ", qui défend " + cel(typ(z), sz);
        }
      }
      return "";
    };
    /* Le point faible f7 (f2 pour les Noirs), défendu seulement par le roi */
    const f7 = w ? 53 : 13;
    const visef7 = ouverture && "nbq".includes(t) && nb[f7] === (w ? "p" : "P") && cibles(nb, a).includes(f7) && !cibles(b, de).includes(f7) &&
      attaquants(nb, f7, !w).every((x) => typ(nb[x]) === "k");

    let ph = "";
    if (enEchecAvant) {
      const donneur = attaquants(b, roiDe(b, w), !w);
      if (m.prise && prec && prec.prise && prec.a === a) ph = sujet + " " + verbe("reprends", "reprennent") + " en " + nc(a) + " avec " + (moi ? (FEM[t] ? "ta " : "ton ") + NOM[t] : (FEM[t] ? "la " : "le ") + NOM[t]);
      else if (t === "k") ph = moi ? "Ton roi sort de l'échec en " + nc(a) : "Le roi " + coul[0] + " sort de l'échec en " + nc(a);
      else if (m.prise && donneur.includes(a)) ph = Sa(t) + " prend " + cel(typ(b[a])) + " qui donnait échec";
      else ph = sujet + " " + verbe("pares", "parent") + " l'échec en plaçant " + (moi ? (FEM[t] ? "ta " : "ton ") + NOM[t] : (FEM[t] ? "la " : "le ") + NOM[t]) + " en " + nc(a);
    } else if (m.roque) {
      ph = m.roque === "K"
        ? (moi ? "Tu roques : ton roi est à l'abri et ta tour entre en jeu" : Eux + " roquent : leur roi se met à l'abri")
        : (moi ? "Tu fais le grand roque : ton roi part à l'aile dame et ta tour arrive au centre" : Eux + " font le grand roque : leur tour arrive au centre");
    } else if (m.promo) {
      ph = (moi ? "Ton pion arrive en " : "Le pion " + coul[0] + " arrive en ") + nc(a) + " et devient " + (m.promo.toUpperCase() === "Q" ? "une dame" : "un" + (FEM[typ(m.promo)] ? "e " : " ") + NOM[typ(m.promo)]);
    } else if (m.prise) {
      const pris = typ(m.prise), vp = VAL[pris], recapture = prec && prec.prise && prec.a === a;
      const defendue = attaquants(nb, a, !w).length > 0, repris = suiv && suiv.prise && suiv.a === a;
      const enRetour = !recapture && prec && prec.prise && prec.a !== a && vp > 0 && VAL[typ(prec.prise)] === vp;
      const gambit = ouverture && pris === "p" && prec && !prec.prise && prec.a === a && typ(prec.piece) === "p" && !attaquants(b, a, !w).length;
      let pers = "il";
      if (recapture) pers = moi ? "tu" : "ils";
      if (recapture) ph = sujet + " " + verbe("reprends", "reprennent") + " en " + nc(a) + " avec " + (moi ? (FEM[t] ? "ta " : "ton ") + NOM[t] : (FEM[t] ? "la " : "le ") + NOM[t]);
      else if (m.enPassant) ph = (moi ? "Ton pion" : "Le pion " + coul[0]) + " prend en passant en " + nc(a);
      else if (gambit) ph = sujet + " " + verbe("acceptes", "acceptent") + " le gambit : " + sa(t) + " prend " + cel(pris, a);
      else if (enRetour) ph = "En retour, " + sa(t) + " prend " + cel(pris, a);
      else if (!defendue) ph = Sa(t) + " prend " + cel(pris, a) + ", qui n'était pas défendu" + (FEM[pris] ? "e" : "");
      else if (vp > v) ph = Sa(t) + " prend " + cel(pris, a) + " : " + (moi ? "tu gagnes " : eux + " gagnent ") + (pris === "r" && vp - v === 2 ? "la qualité" : "du matériel");
      else if (pris === t && repris) { ph = sujet + " " + verbe("échanges", "échangent") + " les " + PLUR[t] + " en " + nc(a); pers = moi ? "tu" : "ils"; }
      else ph = Sa(t) + " prend " + cel(pris, a);
      const tm = defendue ? "" : texteMenace(pers);
      if (tm) ph += (ph.includes("qui n'était pas") ? ", et " : " et ") + tm;
      if (echec) ph += ph.includes(" avec ") ? ". Échec" : ", avec échec";
    } else {
      const avantMenacee = menacee(b, de), apresMenacee = menacee(nb, a);
      const protegees = [];
      b.forEach((p, s) => {
        if (!p || s === de || blanc(p) !== w || !menacee(b, s) || menacee(nb, s)) return;
        protegees.push(s);
      });
      const zone = (() => {
        if (t === "p" || t === "k") return false;
        const z = zoneRoi(roiDe(nb, !w)), avant = cibles(b, de).filter((s) => z.includes(s)).length;
        return cibles(nb, a).filter((s) => z.includes(s)).length >= 2 && avant < 2;
      })();
      const roiAdv = roiDe(nb, !w), roque = R(roiAdv) === (w ? 7 : 0) && (F(roiAdv) >= 6 || F(roiAdv) <= 2);
      const tm = texteMenace("il");
      const dev = (t === "n" || t === "b") && i < 30 && R(de) === (w ? 0 : 7) && [1, 2, 5, 6].includes(F(de));
      const fianchetto = t === "b" && dev && [9, 14, 49, 54].includes(a) && nb[a + (w ? 8 : -8)] === (w ? "P" : "p");
      const cl = !tm && ouverture ? texteClouage() : "";
      if (echec && echecDirect) ph = Sa(t) + " donne échec en " + nc(a) + (tm ? " et " + tm : "");
      else if (echec) ph = "Échec à la découverte : " + sa(t) + " va en " + nc(a) + (tm ? " et " + tm : "");
      else if (tm) ph = Sa(t) + " " + tm;
      else if (cl) ph = Sa(t) + " " + cl;
      else if (avantMenacee && !apresMenacee && t !== "p") ph = Sa(t) + (moi ? " était attaqué" + (FEM[t] ? "e" : "") + " : " + (FEM[t] ? "elle" : "il") : ", attaqué" + (FEM[t] ? "e" : "") + ",") + " se met à l'abri en " + nc(a);
      else if (protegees.length) {
        const s = protegees[0], p = b[s];
        ph = Sa(t) + " " + (attaquants(nb, s, w).includes(a) ? "protège " : "met fin à la menace sur ") + mienne(typ(p), s);
      } else if (ouverture && t !== "p" && t !== "k" && texteDefenseur()) {
        ph = Sa(t) + " " + texteDefenseur();
      } else if (t === "n" && (w ? R(a) >= 4 : R(a) <= 3) && horsPions(nb, a, w) && attaquants(nb, a, w).some((x) => typ(nb[x]) === "p")) {
        ph = Sa(t) + " s'installe en " + nc(a) + ", une case forte : aucun pion " + (moi ? coul[0] : "à toi") + " ne peut plus le chasser";
      } else if (t === "r") {
        const f = F(a), miens = pionsSur(nb, f, w).length, siens = pionsSur(nb, f, !w).length;
        const autre = nb.findIndex((p, s) => s !== a && p === (w ? "R" : "r") && F(s) === f);
        const libre = autre >= 0 && (() => { const [lo, hi] = [Math.min(R(autre), R(a)), Math.max(R(autre), R(a))]; for (let r = lo + 1; r < hi; r++) if (nb[r * 8 + f]) return false; return true; })();
        if (libre && !miens) ph = sujet + " " + verbe("doubles", "doublent") + " les tours sur la colonne " + "abcdefgh"[f];
        else if (R(a) === (w ? 6 : 1) && R(de) !== R(a)) ph = Sa(t) + " entre sur la " + (moi ? "7e" : "2e") + " rangée, derrière les pions";
        else if (!miens && !siens && F(de) !== f) ph = Sa(t) + " prend la colonne ouverte " + "abcdefgh"[f];
        else if (!miens && F(de) !== f) ph = Sa(t) + " se place sur la colonne " + "abcdefgh"[f] + ", à moitié ouverte";
      }
      if (!ph && t === "p") {
        const pass = passe(nb, a), contact = cibles(nb, a).filter((s) => nb[s] === (w ? "p" : "P"));
        const roiMien = roiDe(nb, w), petit = R(roiMien) === (w ? 0 : 7) && F(roiMien) >= 6;
        const depart = R(de) === (w ? 1 : 6), offert = ouverture && attaquants(nb, a, !w).length > 0 && !attaquants(nb, a, w).length;
        /* Fous et dame que la poussée libère */
        const libere = depart && ouverture ? [w ? 2 : 58, w ? 5 : 61, w ? 3 : 59].filter((s) => nb[s] === (w ? (s % 8 === 3 ? "Q" : "B") : (s % 8 === 3 ? "q" : "b")) && mobilite(b, s) <= 1 && mobilite(nb, s) >= 2) : [];
        const libTxt = libere.length ? " et ouvre la route " + libere.map((s) => (s % 8 === 3 ? (moi ? "à ta dame" : "à la dame") : (moi ? "à ton fou " : "au fou ") + nc(s))).join(" et ") : "";
        const prepFianch = depart && (F(a) === 6 || F(a) === 1) && Math.abs(R(a) - R(de)) === 1 && nb[w ? (F(a) === 6 ? 5 : 2) : (F(a) === 6 ? 61 : 58)] === (w ? "B" : "b");
        if (offert) ph = (moi ? "Ton pion va en " : "Le pion " + coul[0] + " va en ") + nc(a) + " et s'offre : c'est un gambit, pour gagner du temps ou le centre";
        else if (pass && (w ? R(a) >= 3 : R(a) <= 4) && !ouverture) ph = (moi ? "Ton pion passé avance" : "Le pion passé " + coul[0] + " avance") + " vers la promotion";
        else if (contact.length) ph = (moi ? "Ton pion attaque le pion " : "Le pion " + coul[0] + " attaque ton pion ") + nc(contact[0]) + " pour ouvrir le jeu" + libTxt;
        else if (petit && F(a) === 7 && R(de) === (w ? 1 : 6) && Math.abs(R(a) - R(de)) === 1 && !finale(nb)) ph = sujet + " " + verbe("donnes", "donnent") + " de l'air " + (moi ? "à ton roi" : "à leur roi") + " : plus de mat sur la dernière rangée";
        else if (prepFianch) ph = (moi ? "Ton pion avance en " : "Le pion " + coul[0] + " avance en ") + nc(a) + " pour préparer le fianchetto du fou en " + nc(a - (w ? 8 : -8)) + " : le fou viendra sur la grande diagonale";
        else if (CENTRE.includes(a) && ouverture) ph = (moi ? "Ton pion prend le centre en " : "Le pion " + coul[0] + " prend le centre en ") + nc(a) + libTxt;
        else ph = (moi ? "Ton pion avance en " : "Le pion " + coul[0] + " avance en ") + nc(a) + (aile(F(a)) === "le centre" ? " et gagne de l'espace au centre" : " sur " + aile(F(a))) + libTxt;
      }
      if (!ph && t === "k") {
        if (finale(nb)) ph = (moi ? "En finale, le roi devient une pièce d'attaque : ton roi" : "En finale, le roi " + coul[0]) + (centreDist(a) < centreDist(de) ? " se rapproche du centre" : " va en " + nc(a));
        else ph = (moi ? "Ton roi" : "Le roi " + coul[0]) + (F(a) >= 6 || F(a) <= 1 ? " se met à l'abri en " : " va en ") + nc(a);
      }
      const grandeDiag = t === "b" && ((a % 9 === 0) || (a % 7 === 0 && a !== 0 && a !== 63)) && !((de % 9 === 0) || (de % 7 === 0 && de !== 0 && de !== 63));
      const echangeur = (t === "n" || t === "b") ? attaquants(b, de, !w).find((x) => "nb".includes(typ(b[x])) && !cibles(nb, x).includes(a)) : undefined;
      const egales = v >= 3 ? cibles(nb, a).filter((s) => nb[s] && blanc(nb[s]) !== w && VAL[typ(nb[s])] === v && !avantCibles.has(s + nb[s])) : [];
      if (!ph && fianchetto) ph = Sa(t) + " se place en fianchetto en " + nc(a) + ", sur la grande diagonale";
      if (!ph && dev) {
        const centre = cibles(nb, a).filter((s) => CENTRE.includes(s) && !cibles(b, de).includes(s));
        ph = Sa(t) + " entre en jeu en " + nc(a) + (centre.length && ouverture ? " et surveille le centre (" + centre.map(nc).join(", ") + ")" : "");
      }
      if (!ph && echangeur !== undefined) ph = Sa(t) + " évite l'échange avec " + cel(typ(b[echangeur]), echangeur) + (grandeDiag ? " et prend la grande diagonale" : " et va en " + nc(a));
      if (!ph && grandeDiag) ph = Sa(t) + " prend la grande diagonale";
      if (!ph && egales.length) ph = Sa(t) + " va en " + nc(a) + " et attaque " + cel(typ(nb[egales[0]]), egales[0]);
      if (!ph) ph = Sa(t) + (t === "q" ? " se place en " : " va en ") + nc(a);
      if (visef7 && !echec && !/f7|f2/.test(ph)) ajout.push("vise le pion " + nc(f7) + ", défendu seulement par " + (moi ? "le roi" : "ton roi"));
      else if (zone && !echec && ph.startsWith(Sa(t)) && !/fourchette|attaque|cloue/.test(ph)) ajout.push("vise " + (roque ? leRoque : leRoi));
      if (ajout.length) ph += (ph.includes(" et ") || ph.includes("(") ? ", d'où " + (FEM[t] ? "elle " : "il ") : " et ") + ajout.join(" et ");
    }
    if (echec && !/échec/i.test(ph)) ph += ". Échec";
    ph += ph.endsWith("!") ? "" : ".";
    /* Menaces de mat : celle que le coup crée, celle qu'il pare */
    const cree = !echec ? matEn1(passer(np)) : null;
    const avant = !enEchecAvant ? matEn1(passer(pos)) : null;
    if (cree) ph += moi ? " Tu menaces le mat en " + nc(cree.a) + " !" : " Attention : " + eux + " menacent le mat en " + nc(cree.a) + " !";
    else if (avant && !echec && !matEn1(np)) ph += moi ? " Tu pares ainsi la menace de mat en " + nc(avant.a) + "." : " " + Eux + " parent ainsi ta menace de mat en " + nc(avant.a) + ".";
    return ph;
  }

  const Explications = { expliquer, phraseEval, matEn1, passer, cibles, attaquants };
  racine.Explications = Explications;
  if (typeof module !== "undefined" && module.exports) module.exports = Explications;
})(typeof globalThis !== "undefined" ? globalThis : this);
