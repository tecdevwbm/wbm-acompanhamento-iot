// ============================================================================
// Robô Automático na Nuvem (Seg a Sex às 08:15 BRT)
// Consulta Lovable (Supabase) com Fallback automático para Postman/MQTT
// e envia os acompanhamentos diretamente para o Google Forms + salva histórico.
// ============================================================================

const fs = require("fs");
const path = require("path");
const fetchSnapshotApi = require("../api/snapshot.js");

const SUPABASE_URL = "https://nwdextnlntvixacrjifv.supabase.co";
const SUPABASE_ANON_KEY = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Im53ZGV4dG5sbnR2aXhhY3JqaWZ2Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzA1MTQyNjQsImV4cCI6MjA4NjA5MDI2NH0.N3bGloWK1RWg6VXKgm2zXxfwOlKn8ubIIzIFSd24BNc";
const LOVABLE_EMAIL = process.env.WBM_LOVABLE_EMAIL || "matheus.coutinho@wbmtechnology.com.br";
const LOVABLE_PASS = process.env.WBM_LOVABLE_PASS || "wbm_technology";
const RESPONSAVEL = process.env.WBM_RESPONSAVEL || "Matheus Coutinho";

const GOOGLE_FORM_POST_URL = "https://docs.google.com/forms/d/e/1FAIpQLSfKZcEDkmh44Anhkyk2EBvYyzl3MdBAaC9h1ckC_OaOzgwj0Q/formResponse";

const FORM_ENTRIES = {
  dataHora: "entry.1202071458",
  responsavel: "entry.1513083425",
  cliente: "entry.1574759881",
  equipamento: "entry.1925839575",
  identificacao: "entry.289370399",
  tipoRegistro: "entry.287916298",
  tipoAcompanhamento: "entry.1368488375",
  fonteInformacoes: "entry.23646529",
  statusOperacional: "entry.1929653038",
  necessitaAcao: "entry.1049771711",
  resumo: "entry.834828785",
  observacoes: "entry.1781559816"
};

const VALID_OPTIONS = {
  responsaveis: ["Helton", "Henrique", "Matheus Ferreira", "Ronilton", "Samuel", "Vitor", "Matheus Coutinho", "Rafael"],
  clientes: ["ArcelorMittal", "UTA SAAE Itabirito Nascente", "ETA SAAE Itabirito", "AvantGarde"],
  equipamentos: ["Control Flow Gate", "Control Parshall Monitor", "Pressure Monitor", "Temp Monitor"],
  identificacoes: [
    "ControlParshal 1 (NASCENTE ITABIRITO)",
    "ControlFlow GATE 1  (ETA ITABIRITO)",
    "PressureMonitor 1 (ETA ITABIRITO)",
    "CONTROLFEED 1 (AVANTGARDE) NS 2112",
    "CONTROLFEED 2 (AVANTGARDE) NS 2111"
  ]
};

const PRIORITY_SPECS = [
  {
    device_id: "ALIMENTADOR_1",
    name: "CONTROLFEED 1 (AVANTGARDE) NS 2112",
    solution_code: "control_feed",
    cliente: "AvantGarde",
    clienteOutro: "",
    equipamento: "Control Flow Gate",
    equipamentoOutro: "",
    identificacao: "CONTROLFEED 1 (AVANTGARDE) NS 2112",
    identificacaoOutro: ""
  },
  {
    device_id: "ALIMENTADOR_2",
    name: "CONTROLFEED 2 (AVANTGARDE) NS 2111",
    solution_code: "control_feed",
    cliente: "AvantGarde",
    clienteOutro: "",
    equipamento: "Control Flow Gate",
    equipamentoOutro: "",
    identificacao: "CONTROLFEED 2 (AVANTGARDE) NS 2111",
    identificacaoOutro: ""
  },
  {
    device_id: "Mestre_CC7B5CF835BC_CP_1",
    name: "ControlParshal 1 (Nascente Itabirito V2)",
    solution_code: "control_parshall_monitor",
    cliente: "UTA SAAE Itabirito Nascente",
    clienteOutro: "",
    equipamento: "Control Parshall Monitor",
    equipamentoOutro: "",
    identificacao: "ControlParshal 1 (NASCENTE ITABIRITO)",
    identificacaoOutro: ""
  },
  {
    device_id: "Mestre_CC7B5CF20D9C_CF_1",
    name: "ControlFlow GATE 1 (ETA Itabirito)",
    solution_code: "control_flow_monitor",
    cliente: "ETA SAAE Itabirito",
    clienteOutro: "",
    equipamento: "Control Flow Gate",
    equipamentoOutro: "",
    identificacao: "ControlFlow GATE 1  (ETA ITABIRITO)",
    identificacaoOutro: ""
  },
  {
    device_id: "Mestre_CC7B5CF20D9C_MP_1",
    name: "PressureMonitor 1 (ETA Itabirito)",
    solution_code: "pressure_monitor",
    cliente: "ETA SAAE Itabirito",
    clienteOutro: "",
    equipamento: "Pressure Monitor",
    equipamentoOutro: "",
    identificacao: "PressureMonitor 1 (ETA ITABIRITO)",
    identificacaoOutro: ""
  },
  {
    device_id: "Mestre_8813BF023168_FRZ_1",
    name: "MONITOR TEMPERATURA FREEZER 1",
    solution_code: "temp_monitor",
    cliente: "Outro",
    clienteOutro: "VITAS UFMG",
    equipamento: "Temp Monitor",
    equipamentoOutro: "",
    identificacao: "Outro",
    identificacaoOutro: "MONITOR TEMPERATURA FREEZER 1 (VITAS UFMG)"
  },
  {
    device_id: "Mestre_CC7B5CFAF980_FRZ_1",
    name: "MONITOR TEMPERATURA FREEZER 2",
    solution_code: "temp_monitor",
    cliente: "Outro",
    clienteOutro: "VITAS UFMG",
    equipamento: "Temp Monitor",
    equipamentoOutro: "",
    identificacao: "Outro",
    identificacaoOutro: "MONITOR TEMPERATURA FREEZER 2 (VITAS UFMG)"
  }
];

function getBrasiliaDateParts() {
  const now = new Date();
  const fmt = new Intl.DateTimeFormat("sv-SE", {
    timeZone: "America/Sao_Paulo",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false
  });
  const str = fmt.format(now); // YYYY-MM-DD HH:MM
  const [dateKey, timeStr] = str.split(" ");
  const [year, month, day] = dateKey.split("-");
  const [hour, minute] = timeStr.split(":");
  const weekday = new Intl.DateTimeFormat("en-US", {
    timeZone: "America/Sao_Paulo",
    weekday: "short"
  }).format(now);
  const minutesOfDay = Number(hour) * 60 + Number(minute);
  return { dateKey, timeStr, year, month, day, hour, minute, weekday, minutesOfDay };
}

function fmtNum(val, dec = 2) {
  if (val === null || val === undefined || Number.isNaN(Number(val))) return "N/D";
  return Number(val).toFixed(dec).replace(".", ",");
}

function formatAgeBR(isoTs) {
  if (!isoTs) return { text: "Sem registro", minutes: Infinity };
  const ms = new Date(isoTs).getTime();
  if (Number.isNaN(ms)) return { text: "Sem registro", minutes: Infinity };
  const mins = Math.max(0, Math.floor((Date.now() - ms) / 60000));
  if (mins < 1) return { text: "agora mesmo", minutes: 0 };
  if (mins < 60) return { text: `há ${mins} min`, minutes: mins };
  const hours = Math.floor(mins / 60);
  const remMins = mins % 60;
  if (hours < 24) return { text: `há ${hours}h ${remMins}min`, minutes: mins };
  const days = Math.floor(hours / 24);
  return { text: `há ${days}d ${hours % 24}h`, minutes: mins };
}

function formatDateTimeBR(isoTs) {
  if (!isoTs) return "Sem registro";
  const dt = new Date(isoTs);
  if (Number.isNaN(dt.getTime())) return String(isoTs);
  return new Intl.DateTimeFormat("pt-BR", {
    timeZone: "America/Sao_Paulo",
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false
  }).format(dt);
}

function formatHoraBR(isoTs, todayDateKey = null) {
  if (!isoTs) return "sem registro recente";
  const dt = new Date(isoTs);
  if (Number.isNaN(dt.getTime())) return "sem registro recente";
  const str = new Intl.DateTimeFormat("sv-SE", {
    timeZone: "America/Sao_Paulo",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false
  }).format(dt);
  const [dKey, tStr] = str.split(" ");
  const [y, m, d] = dKey.split("-");
  const horaFmt = tStr.replace(":", "h");
  if (todayDateKey && dKey === todayDateKey) {
    return `às ${horaFmt}`;
  }
  return `em ${d}/${m}/${y} às ${horaFmt}`;
}

async function fetchLovableData() {
  const authRes = await fetch(`${SUPABASE_URL}/auth/v1/token?grant_type=password`, {
    method: "POST",
    headers: { apikey: SUPABASE_ANON_KEY, "Content-Type": "application/json" },
    body: JSON.stringify({ email: LOVABLE_EMAIL, password: LOVABLE_PASS })
  });
  if (!authRes.ok) throw new Error(`Auth Lovable HTTP ${authRes.status}`);
  const { access_token: token } = await authRes.json();
  const q = async (tbl) => {
    const r = await fetch(`${SUPABASE_URL}/rest/v1/${tbl}?select=*`, {
      headers: { apikey: SUPABASE_ANON_KEY, Authorization: `Bearer ${token}` }
    });
    if (!r.ok) throw new Error(`${tbl} HTTP ${r.status}`);
    return await r.json();
  };

  const [devices, cf, cp, mp, mapped] = await Promise.all([
    q("devices"), q("controlflow_latest"), q("parshall_latest"), q("pressure_latest"), q("telemetry_latest_state")
  ]);

  const byId = (arr) => Object.fromEntries((arr || []).map((x) => [x.device_id, x]));
  return {
    source: "lovable",
    devices: byId(devices),
    cf: byId(cf),
    cp: byId(cp),
    mp: byId(mp),
    mapped: byId(mapped)
  };
}

function fetchMqttSnapshotData() {
  const snapPath = path.join(__dirname, "..", "webapp", "mqtt_snapshot.json");
  let baseSnap = { updated_at: null, devices: {}, recent_log: [] };
  if (fs.existsSync(snapPath)) {
    try {
      baseSnap = JSON.parse(fs.readFileSync(snapPath, "utf8"));
    } catch (_) {}
  }

  return new Promise((resolve) => {
    const mockRes = {
      setHeader() {},
      status() { return this; },
      json(liveData) {
        const merged = {
          updated_at: liveData?.updated_at || baseSnap.updated_at || new Date().toISOString(),
          devices: { ...(baseSnap.devices || {}) },
          recent_log: Array.isArray(liveData?.recent_log) && liveData.recent_log.length > 0
            ? liveData.recent_log
            : (baseSnap.recent_log || [])
        };
        for (const [k, v] of Object.entries(liveData?.devices || {})) {
          if (merged.devices[k]) {
            merged.devices[k] = {
              ...merged.devices[k],
              ...v,
              latest: { ...(merged.devices[k].latest || {}), ...(v.latest || {}) },
              last_seen: v.last_seen || merged.devices[k].last_seen,
              status: v.status || merged.devices[k].status,
              topic: v.topic || merged.devices[k].topic,
              broker: v.broker || merged.devices[k].broker
            };
          } else {
            merged.devices[k] = v;
          }
        }
        resolve(merged);
      }
    };
    fetchSnapshotApi({ method: "GET", waitMs: 65000, waitForDevices: ["ALIMENTADOR_1", "ALIMENTADOR_2"] }, mockRes);
  });
}

function evaluateCommunicationState({ status, expectedIntervalSec, lastSeen, solutionCode, er }) {
  const age = formatAgeBR(lastSeen);
  const explicitOffline = String(status || "").toLowerCase() === "offline";
  const cfNoComm = solutionCode === "control_flow_monitor" && Number(er) === 7;
  const offlineThresholdMin = expectedIntervalSec
    ? Math.max(360, Math.ceil((Number(expectedIntervalSec) * 4) / 60))
    : 1440;
  const staleOffline = !Number.isFinite(age.minutes) || age.minutes > offlineThresholdMin;
  return {
    isOffline: explicitOffline || cfNoComm || staleOffline,
    explicitOffline,
    cfNoComm,
    staleOffline,
    age
  };
}

function buildReportForSpec(spec, lovable, mqttSnap, dtParts) {
  const devLov = lovable?.devices?.[spec.device_id];
  const devMqtt = mqttSnap?.devices?.[spec.device_id];
  const lastSeen = devLov?.last_seen || devMqtt?.last_seen || null;
  const hora = formatHoraBR(lastSeen, dtParts.dateKey);
  const lastSeenBR = formatDateTimeBR(lastSeen);

  let naturalStatus = "Operando normalmente";
  let detalhesAtuais = "";
  let detalhesUltimaLeitura = "";
  let obsNormal = "Equipamento operando normalmente sem alertas ativos.";
  let obsAlerta = "";
  let erCode = 0;

  if (spec.solution_code === "control_feed") {
    const d = devMqtt?.latest || {};
    const ep = d.ep ?? null;
    const eg = d.eg ?? null;
    const v = d.v ?? null;
    const i = d.i ?? null;
    const tp = d.tp ?? null;
    const er = d.er ?? 0;
    erCode = er;

    const hasAlert = er !== 0 || (v !== null && v < 10.8);
    if (hasAlert) naturalStatus = "Operando com observacoes";

    const metricasTxt =
      `nível de estoque em ${fmtNum(ep, 1)}% (${eg ?? "N/D"} g), tensão da bateria em ${fmtNum(v, 2)} V, ` +
      `corrente de ${fmtNum(i, 1)} mA, temperatura interna de ${tp ?? "N/D"} °C e código de erro ${er}.`;
    detalhesAtuais = `Nos dados atuais do equipamento (${spec.device_id}), registra-se ${metricasTxt}`;
    if (ep !== null || v !== null || tp !== null) {
      detalhesUltimaLeitura = `Na última leitura disponível do equipamento (${spec.device_id}), registrava-se ${metricasTxt}`;
    }
    obsNormal = "Alimentador operando normalmente com telemetria MQTT ativa.";
    if (er !== 0) obsAlerta = `Atenção para código de erro reportado: ${er}.`;
    else if (v !== null && v < 10.8) obsAlerta = `Atenção: Tensão da bateria em ${fmtNum(v, 2)} V (abaixo de 10,8 V). Acompanhar alimentação.`;
  } else if (spec.solution_code === "control_parshall_monitor") {
    const cp = lovable?.cp?.[spec.device_id] || {};
    const mv = lovable?.mapped?.[spec.device_id]?.variables || {};
    const dm = devMqtt?.latest || {};
    const vazao = cp.vazao ?? mv.flow?.val ?? dm.vazao ?? null;
    const lamina = cp.lamina ?? mv.water_sheet?.val ?? dm.lamina ?? null;
    const v = cp.tensao ?? mv.voltage?.val ?? dm.tensao ?? null;
    const temp = cp.temp ?? mv.temperature?.val ?? dm.temp ?? null;
    const err = cp.error ?? mv.error_code?.val ?? dm.error ?? 0;

    if (err !== 0 || (v !== null && v < 11.0)) naturalStatus = "Operando com observacoes";

    const metricasTxt =
      `vazão de ${fmtNum(vazao)} m³/h, lâmina d'água de ${fmtNum(lamina)} mm, ` +
      `temperatura de ${fmtNum(temp, 1)} °C e tensão da bateria em ${fmtNum(v)} V.`;
    detalhesAtuais = `Nos parâmetros atuais, registra-se ${metricasTxt}`;
    if (vazao !== null || lamina !== null || v !== null) {
      detalhesUltimaLeitura = `Na última leitura disponível, registrava-se ${metricasTxt}`;
    }
    obsNormal = "Equipamento operando dentro dos parâmetros normais de vazão, nível e bateria.";
    if (err !== 0) obsAlerta = `Atenção: Código de erro ${err} reportado no equipamento.`;
    else if (v !== null && v < 11.0) obsAlerta = `Atenção: Tensão da bateria em ${fmtNum(v)} V (abaixo de 11,0 V). Acompanhar curva de descarga.`;
  } else if (spec.solution_code === "control_flow_monitor") {
    const d = lovable?.cf?.[spec.device_id] || devMqtt?.latest || {};
    const er = d.er ?? 0;
    const po = d.po ?? 0;
    const qc = d.qc ?? 0;
    const qv = d.qv ?? 0;
    erCode = er;

    if (er === 7) naturalStatus = "Sem comunicacao";
    else if (er !== 0) naturalStatus = "Operando com observacoes";

    detalhesAtuais = `Posição da válvula em ${po}%, ${qc} ciclos e ${qv} voltas acumuladas.`;
    detalhesUltimaLeitura = `Na última leitura disponível, a válvula encontrava-se na posição ${po}%, com ${qc} ciclos e ${qv} voltas acumuladas.`;
    obsNormal = "Operação normal via MQTT, sem falhas de atuador ou posicionamento.";
    if (er !== 0) obsAlerta = `Atenção para código de erro reportado: ${er}.`;
  } else if (spec.solution_code === "pressure_monitor") {
    const d = lovable?.mp?.[spec.device_id] || devMqtt?.latest || {};
    const pressao = d.pressao ?? null;
    const temp = d.temp ?? null;
    const err = d.error ?? 0;

    if (err !== 0) naturalStatus = "Operando com observacoes";

    const metricasTxt = `pressão de ${fmtNum(pressao)} bar e temperatura local de ${fmtNum(temp, 1)} °C.`;
    detalhesAtuais = `Pressão atual de ${fmtNum(pressao)} bar e temperatura local de ${fmtNum(temp, 1)} °C.`;
    if (pressao !== null || temp !== null) {
      detalhesUltimaLeitura = `Na última leitura disponível, registrava-se ${metricasTxt}`;
    }
    obsNormal = "Pressão da linha estável e dentro dos limites operacionais.";
    if (err !== 0) obsAlerta = `Atenção: Código de erro ${err} reportado no transmissor de pressão.`;
  } else if (spec.solution_code === "temp_monitor") {
    const mv = lovable?.mapped?.[spec.device_id]?.variables || {};
    const d = devMqtt?.latest || {};
    const tf = mv.freezer_temperature_c?.val ?? d.d3 ?? null;
    const ta = mv.ambient_temperature_c?.val ?? d.d2 ?? null;
    const vcc = mv.supply_voltage_v?.val ?? d.d1 ?? null;
    const limitC = mv.temperature_alert_limit_c?.val ?? d.d9 ?? -50;
    const err = mv.device_error_code?.val ?? d.d5 ?? 0;

    const tempHigh = tf !== null && tf > limitC;
    if (tempHigh || err !== 0) naturalStatus = "Operando com observacoes";

    const metricasTxt =
      `temperatura interna do freezer em ${fmtNum(tf, 1)} °C, temperatura ambiente de ${fmtNum(ta, 1)} °C e alimentação em ${vcc ?? "N/D"} V.`;
    detalhesAtuais = `Temperatura interna do freezer em ${fmtNum(tf, 1)} °C, temperatura ambiente de ${fmtNum(ta, 1)} °C e alimentação em ${vcc ?? "N/D"} V.`;
    if (tf !== null || ta !== null) {
      detalhesUltimaLeitura = `Na última leitura disponível, registrava-se ${metricasTxt}`;
    }
    obsNormal = "Freezer operando normalmente dentro da faixa térmica ultrabaixa esperada.";
    if (tempHigh) obsAlerta = `Atenção: Temperatura (${fmtNum(tf, 1)} °C) acima do limite configurado (${limitC} °C).`;
    else if (err !== 0) obsAlerta = `Atenção: Código de erro ${err} reportado no monitor de temperatura.`;
  }

  const comm = evaluateCommunicationState({
    status: devLov?.status || devMqtt?.status,
    expectedIntervalSec: devLov?.expected_interval_seconds,
    lastSeen,
    solutionCode: spec.solution_code,
    er: erCode
  });

  const statusOperacional = comm.isOffline ? "Sem comunicacao" : naturalStatus;
  let necessitaAcao = "Nao";
  let resumo = "";
  let observacoes = obsNormal;
  const idadeTxt = comm.age.text !== "Sem registro" ? ` (${comm.age.text})` : "";
  const temLeitura = hora !== "sem registro recente";

  if (statusOperacional === "Sem comunicacao") {
    necessitaAcao = "Sim, acompanhamento";
    if (comm.cfNoComm) {
      resumo =
        `Conforme acompanhamento realizado pelo painel de monitoramento, o equipamento encontra-se sem comunicação (Código 7: Sem Comunicação), sem transmissão regular de telemetria. ` +
        (temLeitura ? `A última leitura válida foi registrada ${hora}${idadeTxt}.` : `Não há registro recente de leituras válidas no sistema.`) +
        (detalhesUltimaLeitura ? ` ${detalhesUltimaLeitura}` : "");
      observacoes =
        `Equipamento sem comunicação (Código 7: Sem Comunicação). ` +
        (temLeitura ? `Último pacote recebido ${hora}${idadeTxt}. ` : "") +
        `Necessário verificar alimentação elétrica, conexão RS485/atuador, sinal de conectividade (M2M/Wi-Fi) e acompanhar o restabelecimento.`;
    } else if (temLeitura) {
      resumo =
        `Conforme acompanhamento realizado pelo painel de monitoramento, o equipamento encontra-se sem comunicação no momento, sem transmissão ativa de novos dados. ` +
        `A última leitura válida foi registrada ${hora}${idadeTxt}.` +
        (detalhesUltimaLeitura ? ` ${detalhesUltimaLeitura}` : "");
      observacoes =
        `Equipamento sem comunicação desde ${lastSeenBR}${idadeTxt}. ` +
        `Não há recebimento de novos pacotes de telemetria; verificar alimentação elétrica/bateria, sinal de conectividade (M2M/Wi-Fi) e status do dispositivo em campo.`;
    } else {
      resumo =
        `Conforme acompanhamento realizado pelo painel de monitoramento, o equipamento encontra-se sem comunicação no momento, sem registro recente de transmissão de dados no sistema.`;
      observacoes =
        `Equipamento sem comunicação e sem leituras recentes registradas no painel. Verificar alimentação elétrica/bateria, conectividade (M2M/Wi-Fi/broker) e funcionamento do dispositivo em campo.`;
    }
  } else if (statusOperacional === "Operando com observacoes") {
    necessitaAcao = "Sim, acompanhamento";
    resumo = `Conforme acompanhamento realizado pelo painel de monitoramento, o equipamento encontra-se em operação com observações, com a última leitura registrada ${hora}. ${detalhesAtuais}`;
    observacoes = obsAlerta || "Equipamento operando com observações. Manter acompanhamento remoto dos parâmetros.";
  } else {
    necessitaAcao = "Nao";
    resumo = `Conforme acompanhamento realizado pelo painel de monitoramento, o equipamento encontra-se em funcionamento contínuo e sem interrupções. A transmissão de dados permanece ativa e regular, com a última leitura registrada ${hora}. ${detalhesAtuais}`;
    observacoes = obsNormal;
  }

  return { spec, statusOperacional, necessitaAcao, resumo, observacoes };
}

function setRadioOrOther(params, key, valid, val, otherText) {
  if (val !== "Outro" && valid.includes(val)) {
    params.set(key, val);
  } else {
    params.set(key, "__other_option__");
    params.set(`${key}.other_option_response`, otherText || val || "");
  }
}

async function submitToGoogleForms(rep, dtParts) {
  const params = new URLSearchParams();
  params.set(`${FORM_ENTRIES.dataHora}_year`, dtParts.year);
  params.set(`${FORM_ENTRIES.dataHora}_month`, dtParts.month);
  params.set(`${FORM_ENTRIES.dataHora}_day`, dtParts.day);
  params.set(`${FORM_ENTRIES.dataHora}_hour`, dtParts.hour);
  params.set(`${FORM_ENTRIES.dataHora}_minute`, dtParts.minute);

  setRadioOrOther(params, FORM_ENTRIES.responsavel, VALID_OPTIONS.responsaveis, RESPONSAVEL, "");
  setRadioOrOther(params, FORM_ENTRIES.cliente, VALID_OPTIONS.clientes, rep.spec.cliente, rep.spec.clienteOutro);
  setRadioOrOther(params, FORM_ENTRIES.equipamento, VALID_OPTIONS.equipamentos, rep.spec.equipamento, rep.spec.equipamentoOutro);
  setRadioOrOther(params, FORM_ENTRIES.identificacao, VALID_OPTIONS.identificacoes, rep.spec.identificacao, rep.spec.identificacaoOutro);
  params.set(FORM_ENTRIES.tipoRegistro, "Acompanhamento");
  params.set(FORM_ENTRIES.tipoAcompanhamento, "Remoto (somente sistema)");
  params.append(FORM_ENTRIES.fonteInformacoes, "Dados do supervisorio");
  params.append(FORM_ENTRIES.fonteInformacoes, "Historico do equipamento");
  params.set(FORM_ENTRIES.statusOperacional, rep.statusOperacional);
  params.set(FORM_ENTRIES.necessitaAcao, rep.necessitaAcao);
  params.set(FORM_ENTRIES.resumo, rep.resumo);
  params.set(FORM_ENTRIES.observacoes, rep.observacoes);
  params.set("fvv", "1");
  params.set("pageHistory", "0");

  const res = await fetch(GOOGLE_FORM_POST_URL, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: params.toString()
  });
  return res.ok;
}

(async () => {
  const dtParts = getBrasiliaDateParts();
  const isDryRun = process.env.DRY_RUN === "true";
  const isForceRun = process.env.FORCE_RUN === "true";

  if (!isDryRun && !isForceRun) {
    if (dtParts.weekday === "Sat" || dtParts.weekday === "Sun") {
      console.log(`[BOT-08:15] Fim de semana em Brasília (${dtParts.dateKey} ${dtParts.timeStr}). Envio automático ignorado.`);
      return;
    }
    if (dtParts.minutesOfDay < 7 * 60 + 30) {
      console.log(`[BOT-08:15] Horário fora da janela comercial (${dtParts.timeStr} BRT). Aguardando janela das 08:15.`);
      return;
    }
  }

  const histPath = path.join(__dirname, "..", "webapp", "cloud_submissions_history.json");
  let histObj = { updated_at: null, submissions: [] };
  if (fs.existsSync(histPath)) {
    try { histObj = JSON.parse(fs.readFileSync(histPath, "utf8")); } catch (_) {}
  }

  let lovable = null;
  try {
    lovable = await fetchLovableData();
    console.log("[BOT-08:15] Dados carregados do Lovable (Supabase)!");
  } catch (e) {
    console.warn("[BOT-08:15] Lovable indisponivel, usando fallback MQTT:", e.message);
  }

  const mqttSnap = await fetchMqttSnapshotData();
  const shouldSubmitForms = !isDryRun;

  for (const spec of PRIORITY_SPECS) {
    const alreadySentToday = histObj.submissions.some(
      (s) => s.dateKey === dtParts.dateKey && s.deviceId === spec.device_id
    );
    if (alreadySentToday) {
      console.log(`[BOT-08:15] ${spec.name} ja enviado hoje (${dtParts.dateKey}). Pulando.`);
      continue;
    }

    const rep = buildReportForSpec(spec, lovable, mqttSnap, dtParts);
    if (isDryRun) {
      console.log(`\n--- DRY RUN: ${spec.name} (${spec.device_id}) ---`);
      console.log(`Status: ${rep.statusOperacional} | Ação: ${rep.necessitaAcao}`);
      console.log(`Resumo: ${rep.resumo}`);
      console.log(`Observacoes: ${rep.observacoes}`);
      continue;
    }

    let ok = true;
    if (shouldSubmitForms) {
      ok = await submitToGoogleForms(rep, dtParts);
    }
    console.log(`[BOT-08:15] ${spec.name} -> Status=${rep.statusOperacional} -> Google Forms HTTP ok=${ok}`);

    if (ok) {
      histObj.submissions.unshift({
        dateKey: dtParts.dateKey,
        timestamp: new Date().toISOString(),
        time: dtParts.timeStr,
        deviceId: spec.device_id,
        deviceName: spec.name,
        cliente: spec.cliente === "Outro" ? spec.clienteOutro : spec.cliente,
        equipamento: spec.equipamento === "Outro" ? spec.equipamentoOutro : spec.equipamento,
        identificacao: spec.identificacao === "Outro" ? spec.identificacaoOutro : spec.identificacao,
        responsavel: RESPONSAVEL,
        statusOperacional: rep.statusOperacional,
        necessitaAcao: rep.necessitaAcao,
        resumo: rep.resumo,
        observacoes: rep.observacoes,
        mode: "Robô Nuvem (08:15)"
      });
    }
  }

  if (isDryRun) {
    console.log("\n[BOT-08:15] DRY_RUN concluido — nenhuma alteracao gravada em Google Forms ou cloud_submissions_history.json.");
    return;
  }

  histObj.updated_at = new Date().toISOString();
  histObj.submissions = histObj.submissions.slice(0, 500);
  fs.writeFileSync(histPath, JSON.stringify(histObj, null, 2));
  console.log("[BOT-08:15] Histórico atualizado em cloud_submissions_history.json");
})();
