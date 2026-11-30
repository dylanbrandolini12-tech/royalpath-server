// Server di Royal Path: gestisce le stanze e inoltra le mosse tra i due giocatori.
// Avvio:  npm install ws   (una sola volta)   poi   node server.js

const { WebSocketServer } = require("ws");

const PORTA = process.env.PORT || 8080;
const ALFABETO = "23456789ABCDEFGHJKLMNPQRSTUVWXYZ";

const wss = new WebSocketServer({ port: PORTA, host: "0.0.0.0" });
const stanze = new Map(); // codice -> { host, ospite }

function nuovoCodice() {
  let c;
  do {
    c = "";
    for (let i = 0; i < 5; i++) c += ALFABETO[Math.floor(Math.random() * ALFABETO.length)];
  } while (stanze.has(c));
  return c;
}

function invia(ws, obj) {
  if (ws && ws.readyState === 1) ws.send(JSON.stringify(obj));
}

function altro(ws) {
  const s = stanze.get(ws.stanza);
  if (!s) return null;
  return s.host === ws ? s.ospite : s.host;
}

function esci(ws) {
  if (!ws.stanza) return;
  const s = stanze.get(ws.stanza);
  if (s) {
    const l_altro = s.host === ws ? s.ospite : s.host;
    invia(l_altro, { tipo: "avversario_uscito" });
    if (l_altro) l_altro.stanza = null;
    stanze.delete(ws.stanza);
  }
  ws.stanza = null;
}

wss.on("connection", (ws, req) => {
  console.log("Connesso:", req.socket.remoteAddress);
  ws.stanza = null;

  ws.on("message", (dati) => {
    let m;
    try {
      m = JSON.parse(dati.toString());
    } catch (e) {
      return;
    }

    if (m.tipo === "crea_stanza") {
      esci(ws);
      const codice = nuovoCodice();
      stanze.set(codice, { host: ws, ospite: null });
      ws.stanza = codice;
      console.log("Stanza creata:", codice);
      invia(ws, { tipo: "stanza_creata", codice });
    } else if (m.tipo === "entra_stanza") {
      const codice = String(m.codice || "").trim().toUpperCase();
      const s = stanze.get(codice);
      if (!s) {
        invia(ws, { tipo: "errore", messaggio: "Codice non trovato: controlla di averlo scritto giusto." });
      } else if (s.ospite) {
        invia(ws, { tipo: "errore", messaggio: "La stanza è già piena." });
      } else {
        s.ospite = ws;
        ws.stanza = codice;
        console.log("Ospite entrato in:", codice);
        invia(ws, { tipo: "entrato" });
        invia(s.host, { tipo: "partita_pronta" });
        invia(s.ospite, { tipo: "partita_pronta" });
      }
    } else if (m.tipo === "dati_gioco") {
      invia(altro(ws), { tipo: "dati_gioco", payload: m.payload });
    }
  });

  ws.on("close", () => {
    console.log("Disconnesso");
    esci(ws);
  });
  ws.on("error", () => {});
});

console.log("Server Royal Path in ascolto sulla porta " + PORTA);
