(() => {
  "use strict";

  const $ = (selector) => document.querySelector(selector);
  const COLORS = ["#c5f36b", "#73d6cf", "#a99af7", "#f0ac71", "#ee7f9c", "#77a9ee", "#b2cb86"];
  const SIDEBAR = 246;
  const DB_NAME = "synthissity-audio";
  const DB_VERSION = 1;
  let audioContext = null;
  let masterGain = null;
  let masterAnalyser = null;
  let trackNodes = new Map();
  let activeSources = new Set();
  let decodedAssets = new Map();
  let assetDbPromise = null;
  let rafId = 0;
  let toastTimer = 0;
  let recordingStream = null;
  let mediaRecorder = null;
  let recordedChunks = [];
  let loopRestarting = false;
  let selectedRegionId = null;
  let recordingStartBeat = 0;

  const state = {
    project: null,
    view: "arrange",
    selectedTrackId: "keys",
    playhead: 0,
    playing: false,
    recording: false,
    loop: true,
    zoom: 1,
    transportStartTime: 0,
    transportStartBeat: 0,
    transportTempo: 120
  };

  function uid(prefix) {
    return (prefix || "id") + "-" + Math.random().toString(36).slice(2, 9) + Date.now().toString(36).slice(-4);
  }

  function makeNote(pitch, startBeat, duration, velocity) {
    return { id: uid("note"), pitch, startBeat, duration, velocity: velocity || 96 };
  }

  function makeTrack(name, instrument, color) {
    return {
      id: uid("track"),
      name,
      type: instrument === "audio" ? "audio" : instrument === "drums" ? "drummer" : "software-instrument",
      instrument,
      color: color || COLORS[0],
      muted: false,
      solo: false,
      volume: 0.78,
      pan: 0,
      effects: { cutoff: 16000, reverb: 0.08, delay: 0.02 },
      regions: []
    };
  }

  function makeRegion(track, name, notes, startBeat, duration) {
    return {
      id: uid("region"),
      kind: "midi",
      trackId: track.id,
      name,
      startBeat: startBeat || 0,
      duration: duration || 16,
      notes: notes || []
    };
  }

  function makeDemoProject() {
    const keys = makeTrack("Glass Keys", "keys", COLORS[0]);
    keys.regions.push(makeRegion(keys, "Midnight Chords", [
      makeNote(60, 0, 1.8), makeNote(64, 0, 1.8), makeNote(67, 0, 1.8),
      makeNote(62, 2, 1.8), makeNote(65, 2, 1.8), makeNote(69, 2, 1.8),
      makeNote(59, 4, 1.8), makeNote(62, 4, 1.8), makeNote(67, 4, 1.8),
      makeNote(60, 6, 1.8), makeNote(64, 6, 1.8), makeNote(67, 6, 1.8),
      makeNote(60, 8, 1.8), makeNote(64, 8, 1.8), makeNote(67, 8, 1.8),
      makeNote(62, 10, 1.8), makeNote(65, 10, 1.8), makeNote(69, 10, 1.8),
      makeNote(59, 12, 1.8), makeNote(62, 12, 1.8), makeNote(67, 12, 1.8),
      makeNote(60, 14, 1.8), makeNote(64, 14, 1.8), makeNote(67, 14, 1.8)
    ], 0, 16));

    const bass = makeTrack("Sub Current", "bass", COLORS[1]);
    bass.regions.push(makeRegion(bass, "Low End", [
      makeNote(36, 0, 0.8, 110), makeNote(36, 1, 0.45), makeNote(43, 2, 0.8),
      makeNote(36, 3, 0.7), makeNote(35, 4, 0.8), makeNote(35, 5, 0.45),
      makeNote(41, 6, 0.8), makeNote(35, 7, 0.7), makeNote(36, 8, 0.8),
      makeNote(36, 9, 0.45), makeNote(43, 10, 0.8), makeNote(36, 11, 0.7),
      makeNote(35, 12, 0.8), makeNote(35, 13, 0.45), makeNote(41, 14, 0.8),
      makeNote(35, 15, 0.7)
    ], 0, 16));

    const pad = makeTrack("Soft Horizon", "pad", COLORS[2]);
    pad.volume = 0.42;
    pad.effects.reverb = 0.36;
    pad.regions.push(makeRegion(pad, "Atmosphere", [
      makeNote(48, 0, 3.8, 80), makeNote(55, 0, 3.8, 80), makeNote(60, 0, 3.8, 80),
      makeNote(50, 4, 3.8, 80), makeNote(57, 4, 3.8, 80), makeNote(62, 4, 3.8, 80),
      makeNote(47, 8, 3.8, 80), makeNote(55, 8, 3.8, 80), makeNote(59, 8, 3.8, 80),
      makeNote(48, 12, 3.8, 80), makeNote(55, 12, 3.8, 80), makeNote(60, 12, 3.8, 80)
    ], 0, 16));

    const drums = makeTrack("Pulse Kit", "drums", COLORS[3]);
    drums.regions.push(makeRegion(drums, "Pocket Groove", [
      makeNote(36, 0, 0.18, 115), makeNote(42, 0, 0.12, 65), makeNote(42, 0.5, 0.12, 58),
      makeNote(38, 1, 0.16, 104), makeNote(42, 1, 0.12, 65), makeNote(42, 1.5, 0.12, 55),
      makeNote(36, 2, 0.18, 108), makeNote(42, 2, 0.12, 62), makeNote(42, 2.5, 0.12, 56),
      makeNote(38, 3, 0.16, 103), makeNote(42, 3, 0.12, 62), makeNote(42, 3.5, 0.12, 56),
      makeNote(36, 4, 0.18, 115), makeNote(42, 4, 0.12, 65), makeNote(42, 4.5, 0.12, 58),
      makeNote(38, 5, 0.16, 104), makeNote(42, 5, 0.12, 65), makeNote(42, 5.5, 0.12, 55),
      makeNote(36, 6, 0.18, 108), makeNote(42, 6, 0.12, 62), makeNote(42, 6.5, 0.12, 56),
      makeNote(38, 7, 0.16, 103), makeNote(42, 7, 0.12, 62), makeNote(42, 7.5, 0.12, 56),
      makeNote(36, 8, 0.18, 115), makeNote(42, 8, 0.12, 65), makeNote(42, 8.5, 0.12, 58),
      makeNote(38, 9, 0.16, 104), makeNote(42, 9, 0.12, 65), makeNote(42, 9.5, 0.12, 55),
      makeNote(36, 10, 0.18, 108), makeNote(42, 10, 0.12, 62), makeNote(42, 10.5, 0.12, 56),
      makeNote(38, 11, 0.16, 103), makeNote(42, 11, 0.12, 62), makeNote(42, 11.5, 0.12, 56),
      makeNote(36, 12, 0.18, 115), makeNote(42, 12, 0.12, 65), makeNote(42, 12.5, 0.12, 58),
      makeNote(38, 13, 0.16, 104), makeNote(42, 13, 0.12, 65), makeNote(42, 13.5, 0.12, 55),
      makeNote(36, 14, 0.18, 108), makeNote(42, 14, 0.12, 62), makeNote(42, 14.5, 0.12, 56),
      makeNote(38, 15, 0.16, 103), makeNote(42, 15, 0.12, 62), makeNote(42, 15.5, 0.12, 56)
    ], 0, 16));

    return {
      name: "Midnight Session",
      tempo: 112,
      timeSignature: [4, 4],
      masterVolume: 0.82,
      metronomeEnabled: true,
      tracks: [keys, bass, pad, drums]
    };
  }

  function escapeHtml(value) {
    return String(value).replace(/[&<>"']/g, function (char) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[char];
    });
  }

  function showToast(message, duration) {
    const toast = $("#toast");
    toast.textContent = message;
    toast.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toast.classList.remove("show"), duration || 2600);
  }

  function setAudioStatus(message) {
    $("#audio-status").textContent = message;
  }

  function saveProject() {
    try {
      localStorage.setItem("synthissity-project-v1", JSON.stringify(state.project));
      $("#save-state").innerHTML = "<b></b> Lokal gespeichert";
    } catch (error) {
      $("#save-state").textContent = "Speicher voll";
      showToast("Lokaler Speicher ist voll. Exportiere einen WAV-Mix als Backup.");
    }
  }

  function restoreProject() {
    try {
      const raw = localStorage.getItem("synthissity-project-v1");
      if (!raw) return makeDemoProject();
      const saved = JSON.parse(raw);
      if (!saved || !Array.isArray(saved.tracks) || typeof saved.tempo !== "number") return makeDemoProject();
      saved.tracks.forEach((track) => {
        if (!track.effects) track.effects = { cutoff: 16000, reverb: 0, delay: 0 };
        if (!Array.isArray(track.regions)) track.regions = [];
        track.regions.forEach((region) => {
          if (!Array.isArray(region.notes)) region.notes = [];
        });
      });
      return saved;
    } catch (_) {
      return makeDemoProject();
    }
  }

  function openAssetDb() {
    if (!("indexedDB" in window)) return Promise.reject(new Error("IndexedDB nicht verfügbar"));
    if (!assetDbPromise) {
      assetDbPromise = new Promise((resolve, reject) => {
        const request = indexedDB.open(DB_NAME, DB_VERSION);
        request.onupgradeneeded = () => {
          if (!request.result.objectStoreNames.contains("assets")) {
            request.result.createObjectStore("assets", { keyPath: "id" });
          }
        };
        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(request.error || new Error("IndexedDB konnte nicht geöffnet werden"));
      });
    }
    return assetDbPromise;
  }

  async function saveAsset(asset) {
    const db = await openAssetDb();
    return new Promise((resolve, reject) => {
      const transaction = db.transaction("assets", "readwrite");
      transaction.objectStore("assets").put(asset);
      transaction.oncomplete = () => resolve();
      transaction.onerror = () => reject(transaction.error);
    });
  }

  async function loadAsset(id) {
    const db = await openAssetDb();
    return new Promise((resolve, reject) => {
      const request = db.transaction("assets", "readonly").objectStore("assets").get(id);
      request.onsuccess = () => resolve(request.result || null);
      request.onerror = () => reject(request.error);
    });
  }

  function audioContextConstructor() {
    return window.AudioContext || window.webkitAudioContext;
  }

  async function ensureAudio() {
    if (!audioContext) {
      const Constructor = audioContextConstructor();
      if (!Constructor) throw new Error("Dieser Browser unterstützt Web Audio nicht.");
      audioContext = new Constructor();
    }
    if (audioContext.state === "suspended") await audioContext.resume();
    if (!masterGain) {
      masterGain = audioContext.createGain();
      masterAnalyser = audioContext.createAnalyser();
      masterAnalyser.fftSize = 512;
      const limiter = audioContext.createDynamicsCompressor();
      limiter.threshold.value = -3;
      limiter.knee.value = 0;
      limiter.ratio.value = 18;
      limiter.attack.value = 0.003;
      limiter.release.value = 0.12;
      masterGain.connect(limiter);
      limiter.connect(masterAnalyser);
      masterAnalyser.connect(audioContext.destination);
      masterGain.gain.value = state.project.masterVolume;
    }
    return audioContext;
  }

  function makeImpulse(context) {
    const length = Math.floor(context.sampleRate * 1.25);
    const impulse = context.createBuffer(2, length, context.sampleRate);
    for (let channel = 0; channel < 2; channel += 1) {
      const data = impulse.getChannelData(channel);
      for (let i = 0; i < length; i += 1) data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / length, 2.7) * 0.36;
    }
    return impulse;
  }

  function makeTrackNodes(context, track, destination) {
    const input = context.createGain();
    const filter = context.createBiquadFilter();
    const compressor = context.createDynamicsCompressor();
    const panner = context.createStereoPanner();
    const volume = context.createGain();
    const analyser = context.createAnalyser();
    const reverbSend = context.createGain();
    const convolver = context.createConvolver();
    const reverbReturn = context.createGain();
    const delaySend = context.createGain();
    const delay = context.createDelay(2);
    const feedback = context.createGain();

    filter.type = "lowpass";
    compressor.threshold.value = -18;
    compressor.ratio.value = 2.5;
    compressor.attack.value = 0.008;
    compressor.release.value = 0.16;
    analyser.fftSize = 256;
    convolver.buffer = makeImpulse(context);
    delay.delayTime.value = 0.28;
    feedback.gain.value = 0.22;
    reverbReturn.gain.value = 0.35;

    input.connect(filter);
    filter.connect(compressor);
    compressor.connect(panner);
    panner.connect(volume);
    volume.connect(analyser);
    analyser.connect(destination);
    filter.connect(reverbSend);
    reverbSend.connect(convolver);
    convolver.connect(reverbReturn);
    reverbReturn.connect(panner);
    filter.connect(delaySend);
    delaySend.connect(delay);
    delay.connect(feedback);
    feedback.connect(delay);
    delay.connect(panner);

    const nodes = { input, filter, compressor, panner, volume, analyser, reverbSend, reverbReturn, delaySend, delay, feedback };
    applyTrackSettings(nodes, track, true);
    return nodes;
  }

  function applyTrackSettings(nodes, track, audible) {
    nodes.filter.frequency.value = Math.max(40, Math.min(19000, track.effects.cutoff || 16000));
    nodes.compressor.threshold.value = -18;
    nodes.panner.pan.value = Math.max(-1, Math.min(1, track.pan || 0));
    nodes.volume.gain.value = audible ? Math.max(0, Math.min(1.25, track.volume)) : 0;
    nodes.reverbSend.gain.value = Math.max(0, Math.min(0.9, track.effects.reverb || 0));
    nodes.delaySend.gain.value = Math.max(0, Math.min(0.8, track.effects.delay || 0));
  }

  function syncTrackNodes() {
    if (!audioContext || !masterGain) return;
    const tracks = state.project.tracks;
    const hasSolo = tracks.some((track) => track.solo);
    const ids = new Set(tracks.map((track) => track.id));
    Array.from(trackNodes.entries()).forEach(([id, nodes]) => {
      if (!ids.has(id)) {
        try { nodes.input.disconnect(); nodes.volume.disconnect(); } catch (_) {}
        trackNodes.delete(id);
      }
    });
    tracks.forEach((track) => {
      let nodes = trackNodes.get(track.id);
      if (!nodes) {
        nodes = makeTrackNodes(audioContext, track, masterGain);
        trackNodes.set(track.id, nodes);
      }
      applyTrackSettings(nodes, track, !track.muted && (!hasSolo || track.solo));
    });
    masterGain.gain.value = state.project.masterVolume;
  }

  function addActiveSource(source) {
    activeSources.add(source);
    source.addEventListener("ended", () => activeSources.delete(source), { once: true });
  }

  function stopSources() {
    activeSources.forEach((source) => {
      try { source.stop(); } catch (_) {}
    });
    activeSources.clear();
  }

  function scheduleDrum(context, nodes, pitch, when, velocity) {
    const level = Math.max(0.05, Math.min(1, velocity / 127));
    const gain = context.createGain();
    gain.connect(nodes.input);
    if (pitch === 36 || pitch === 35) {
      const osc = context.createOscillator();
      osc.type = "sine";
      osc.frequency.setValueAtTime(150, when);
      osc.frequency.exponentialRampToValueAtTime(42, when + 0.16);
      gain.gain.setValueAtTime(level * 0.8, when);
      gain.gain.exponentialRampToValueAtTime(0.001, when + 0.38);
      osc.connect(gain);
      osc.start(when);
      osc.stop(when + 0.4);
      addActiveSource(osc);
      return;
    }
    const length = Math.max(1, Math.floor(context.sampleRate * 0.2));
    const buffer = context.createBuffer(1, length, context.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i += 1) data[i] = Math.random() * 2 - 1;
    const noise = context.createBufferSource();
    noise.buffer = buffer;
    const filter = context.createBiquadFilter();
    filter.type = pitch === 42 || pitch === 46 ? "highpass" : "bandpass";
    filter.frequency.value = pitch === 42 || pitch === 46 ? 7200 : 1850;
    filter.Q.value = 0.55;
    noise.connect(filter);
    filter.connect(gain);
    const decay = pitch === 38 ? 0.22 : 0.09;
    gain.gain.setValueAtTime(level * (pitch === 38 ? 0.5 : 0.27), when);
    gain.gain.exponentialRampToValueAtTime(0.001, when + decay);
    noise.start(when);
    noise.stop(when + decay + 0.02);
    addActiveSource(noise);
  }

  function scheduleSynth(context, nodes, track, pitch, duration, when, velocity) {
    if (track.instrument === "drums" || track.type === "drummer") {
      scheduleDrum(context, nodes, pitch, when, velocity || 95);
      return;
    }
    const frequency = 440 * Math.pow(2, (pitch - 69) / 12);
    const isBass = track.instrument === "bass";
    const isPad = track.instrument === "pad";
    const attack = isPad ? 0.24 : isBass ? 0.012 : 0.02;
    const release = isPad ? 0.58 : isBass ? 0.13 : 0.22;
    const level = Math.max(0.03, Math.min(1, (velocity || 96) / 127)) * (isPad ? 0.17 : 0.25);
    const voice = context.createGain();
    const voiceFilter = context.createBiquadFilter();
    const osc = context.createOscillator();
    voiceFilter.type = "lowpass";
    voiceFilter.frequency.value = isBass ? 980 : isPad ? 2600 : 5200;
    voiceFilter.Q.value = isBass ? 1.0 : 0.5;
    voice.gain.setValueAtTime(0.0001, when);
    voice.gain.linearRampToValueAtTime(level, when + attack);
    voice.gain.setValueAtTime(level, when + Math.max(attack, duration - 0.035));
    voice.gain.exponentialRampToValueAtTime(0.0001, when + duration + release);
    osc.type = isBass ? "triangle" : isPad ? "sawtooth" : "triangle";
    osc.frequency.value = frequency;
    osc.connect(voiceFilter);
    voiceFilter.connect(voice);
    voice.connect(nodes.input);
    osc.start(when);
    osc.stop(when + duration + release + 0.03);
    addActiveSource(osc);
    if (!isBass) {
      const harmonic = context.createOscillator();
      const harmonicGain = context.createGain();
      harmonic.type = "sine";
      harmonic.frequency.value = frequency * 2;
      harmonicGain.gain.value = isPad ? 0.18 : 0.1;
      harmonic.connect(harmonicGain);
      harmonicGain.connect(voiceFilter);
      harmonic.start(when);
      harmonic.stop(when + duration + release + 0.03);
      addActiveSource(harmonic);
    }
  }

  function midiEndBeat() {
    let end = 16;
    state.project.tracks.forEach((track) => track.regions.forEach((region) => {
      end = Math.max(end, region.startBeat + region.duration);
    }));
    return end;
  }

  function currentBeat() {
    if (!state.playing || !audioContext) return state.playhead;
    return state.transportStartBeat + ((audioContext.currentTime - state.transportStartTime) * state.transportTempo) / 60;
  }

  async function getDecodedAsset(assetId) {
    if (decodedAssets.has(assetId)) return decodedAssets.get(assetId);
    const asset = await loadAsset(assetId);
    if (!asset || !asset.blob) throw new Error("Die Audiodatei fehlt im lokalen Speicher. Bitte importiere sie erneut.");
    const context = await ensureAudio();
    const buffer = await context.decodeAudioData(await asset.blob.arrayBuffer());
    decodedAssets.set(assetId, buffer);
    return buffer;
  }

  async function scheduleAudioRegion(context, nodes, region, startBeat, startTime, tempo) {
    if (!region.assetId) return;
    const buffer = await getDecodedAsset(region.assetId);
    const secondsPerBeat = 60 / tempo;
    const regionStart = region.startBeat;
    const audibleStart = Math.max(regionStart, startBeat);
    const offset = Math.max(0, (region.sourceOffset || 0) + (audibleStart - regionStart) * secondsPerBeat);
    const duration = Math.min((region.startBeat + region.duration - audibleStart) * secondsPerBeat, buffer.duration - offset);
    if (duration <= 0.01) return;
    const source = context.createBufferSource();
    source.buffer = buffer;
    source.connect(nodes.input);
    source.start(startTime + Math.max(0, (audibleStart - startBeat) * secondsPerBeat), offset, duration);
    addActiveSource(source);
  }

  function scheduleClick(when, accent) {
    if (!audioContext || !masterGain) return;
    const osc = audioContext.createOscillator();
    const gain = audioContext.createGain();
    osc.type = "sine";
    osc.frequency.value = accent ? 1320 : 880;
    gain.gain.setValueAtTime(accent ? 0.15 : 0.09, when);
    gain.gain.exponentialRampToValueAtTime(0.001, when + 0.055);
    osc.connect(gain);
    gain.connect(masterGain);
    osc.start(when);
    osc.stop(when + 0.06);
    addActiveSource(osc);
  }

  async function playFromBeat(beat) {
    try {
      const context = await ensureAudio();
      stopSources();
      syncTrackNodes();
      const start = Math.max(0, beat);
      const when = context.currentTime + 0.09;
      const tempo = state.project.tempo;
      const end = midiEndBeat();
      const secondsPerBeat = 60 / tempo;
      state.transportStartTime = when;
      state.transportStartBeat = start;
      state.transportTempo = tempo;
      for (const track of state.project.tracks) {
        const nodes = trackNodes.get(track.id);
        if (!nodes) continue;
        for (const region of track.regions) {
          if (region.kind === "audio") {
            await scheduleAudioRegion(context, nodes, region, start, when, tempo);
          } else {
            for (const note of region.notes) {
              const noteBeat = region.startBeat + note.startBeat;
              if (noteBeat < start || noteBeat > end) continue;
              scheduleSynth(context, nodes, track, note.pitch, Math.max(0.035, note.duration * secondsPerBeat), when + (noteBeat - start) * secondsPerBeat, note.velocity);
            }
          }
        }
      }
      if (state.project.metronomeEnabled) {
        for (let beatIndex = Math.ceil(start); beatIndex < end; beatIndex += 1) {
          scheduleClick(when + (beatIndex - start) * secondsPerBeat, beatIndex % state.project.timeSignature[0] === 0);
        }
      }
      state.playhead = start;
      state.playing = true;
      setAudioStatus("PLAYING · " + tempo + " BPM");
      updateTransportButtons();
      cancelAnimationFrame(rafId);
      rafId = requestAnimationFrame(tickTransport);
    } catch (error) {
      state.playing = false;
      updateTransportButtons();
      showToast(error.message || "Audio konnte nicht gestartet werden.");
      setAudioStatus("AUDIO ERROR");
    }
  }

  function pausePlayback() {
    state.playhead = Math.max(0, currentBeat());
    state.playing = false;
    stopSources();
    cancelAnimationFrame(rafId);
    updateTransportButtons();
    setAudioStatus("PAUSED");
    renderPlayhead();
  }

  function stopPlayback(reset) {
    state.playing = false;
    state.recording = false;
    stopSources();
    cancelAnimationFrame(rafId);
    if (reset) state.playhead = 0;
    updateTransportButtons();
    renderPlayhead();
    setAudioStatus("READY · TAP PLAY TO ACTIVATE AUDIO");
  }

  async function togglePlayback() {
    if (state.playing) {
      pausePlayback();
    } else {
      await playFromBeat(state.playhead);
    }
  }

  function tickTransport() {
    if (!state.playing) return;
    const beat = currentBeat();
    if (state.loop && beat >= 16) {
      if (!loopRestarting) {
        loopRestarting = true;
        playFromBeat(0).finally(() => { loopRestarting = false; });
      }
      return;
    }
    if (beat >= midiEndBeat() + 0.2) {
      stopPlayback(true);
      return;
    }
    state.playhead = beat;
    renderPlayhead();
    updatePositionDisplay();
    updateMeters();
    rafId = requestAnimationFrame(tickTransport);
  }

  function updateMeters() {
    if (!masterAnalyser) return;
    const data = new Uint8Array(masterAnalyser.fftSize);
    masterAnalyser.getByteTimeDomainData(data);
    let sum = 0;
    for (let i = 0; i < data.length; i += 1) {
      const sample = (data[i] - 128) / 128;
      sum += sample * sample;
    }
    const level = Math.min(100, Math.sqrt(sum / data.length) * 330);
    $("#meter-left").style.height = Math.max(4, level) + "%";
    $("#meter-right").style.height = Math.max(4, level * 0.93) + "%";
  }

  function updatePositionDisplay() {
    const beat = Math.max(0, state.playhead);
    const bar = Math.floor(beat / 4) + 1;
    const beatInBar = Math.floor(beat % 4) + 1;
    const tick = Math.floor((beat % 1) * 960);
    $("#position-display").textContent =
      String(bar).padStart(3, "0") + " : " + String(beatInBar).padStart(2, "0") + " : " + String(tick).padStart(3, "0");
  }

  function updateTransportButtons() {
    $("#play").classList.toggle("is-playing", state.playing);
    $("#record").classList.toggle("is-recording", state.recording);
    $("#record").setAttribute("aria-label", state.recording ? "Aufnahme stoppen" : "Aufnahme starten");
  }

  async function previewNote(track, pitch) {
    try {
      await ensureAudio();
      syncTrackNodes();
      const nodes = trackNodes.get(track.id);
      if (nodes) scheduleSynth(audioContext, nodes, track, pitch, 0.42, audioContext.currentTime + 0.02, 98);
      setAudioStatus("NOTE PREVIEW · " + pitch);
    } catch (error) {
      showToast(error.message || "Instrument konnte nicht gestartet werden.");
    }
  }

  function audioPeaks(buffer) {
    const data = buffer.getChannelData(0);
    const chunks = 96;
    const size = Math.max(1, Math.floor(data.length / chunks));
    const peaks = [];
    for (let i = 0; i < chunks; i += 1) {
      let peak = 0;
      for (let j = i * size; j < Math.min(data.length, (i + 1) * size); j += 1) peak = Math.max(peak, Math.abs(data[j]));
      peaks.push(Math.max(0.035, peak));
    }
    return peaks;
  }

  async function importAudioFile(file) {
    if (!file) return;
    try {
      const context = await ensureAudio();
      const decoded = await context.decodeAudioData(await file.arrayBuffer());
      const id = uid("audio");
      const peaks = audioPeaks(decoded);
      await saveAsset({ id, name: file.name, blob: file, duration: decoded.duration, peaks });
      decodedAssets.set(id, decoded);
      const track = makeTrack(file.name.replace(/\.[^.]+$/, "").slice(0, 28) || "Audio Import", "audio", COLORS[state.project.tracks.length % COLORS.length]);
      const duration = Math.max(0.25, decoded.duration * state.project.tempo / 60);
      track.regions.push({
        id: uid("region"),
        kind: "audio",
        trackId: track.id,
        name: file.name,
        startBeat: Math.round(state.playhead * 4) / 4,
        duration,
        assetId: id,
        assetName: file.name,
        peaks,
        sourceOffset: 0
      });
      state.project.tracks.push(track);
      state.selectedTrackId = track.id;
      saveProject();
      renderAll();
      showToast("Audio importiert: " + file.name);
      setAudioStatus("AUDIO FILE READY");
    } catch (error) {
      showToast(error.message || "Audioimport fehlgeschlagen.");
    }
  }

  function addAudioTrack() {
    const track = makeTrack("Audio Track " + (state.project.tracks.length + 1), "audio", COLORS[state.project.tracks.length % COLORS.length]);
    state.project.tracks.push(track);
    state.selectedTrackId = track.id;
    saveProject();
    renderAll();
  }

  async function startRecording() {
    try {
      await ensureAudio();
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia || typeof MediaRecorder === "undefined") {
        throw new Error("Mikrofonaufnahme wird in diesem Browser nicht unterstützt. Nutze aktuelles Safari über HTTPS.");
      }
      recordingStartBeat = state.playhead;
      recordingStream = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false },
        video: false
      });
      recordedChunks = [];
      const preferred = ["audio/mp4", "audio/webm;codecs=opus", "audio/webm"].find((type) => MediaRecorder.isTypeSupported(type));
      mediaRecorder = new MediaRecorder(recordingStream, preferred ? { mimeType: preferred } : undefined);
      mediaRecorder.ondataavailable = (event) => {
        if (event.data && event.data.size) recordedChunks.push(event.data);
      };
      mediaRecorder.onerror = () => showToast("Aufnahmefehler. Bitte Mikrofonverbindung prüfen.");
      mediaRecorder.onstop = finishRecording;
      mediaRecorder.start(250);
      state.recording = true;
      updateTransportButtons();
      setAudioStatus("RECORDING · MICROPHONE");
      if (!state.playing) await playFromBeat(state.playhead);
      state.recording = true;
      updateTransportButtons();
    } catch (error) {
      showToast(error.message || "Mikrofon konnte nicht geöffnet werden.");
      setAudioStatus("MICROPHONE NOT READY");
    }
  }

  function stopRecording() {
    if (!mediaRecorder || mediaRecorder.state === "inactive") return;
    mediaRecorder.stop();
  }

  async function finishRecording() {
    if (recordingStream) recordingStream.getTracks().forEach((track) => track.stop());
    recordingStream = null;
    const blob = new Blob(recordedChunks, { type: (mediaRecorder && mediaRecorder.mimeType) || "audio/webm" });
    mediaRecorder = null;
    state.recording = false;
    updateTransportButtons();
    if (!blob.size) {
      showToast("Es wurde kein Audiosignal aufgenommen.");
      return;
    }
    try {
      const context = await ensureAudio();
      const decoded = await context.decodeAudioData(await blob.arrayBuffer());
      const id = uid("recording");
      const peaks = audioPeaks(decoded);
      await saveAsset({ id, name: "Microphone Take", blob, duration: decoded.duration, peaks });
      decodedAssets.set(id, decoded);
      const track = makeTrack("Mic Take " + (state.project.tracks.length + 1), "audio", COLORS[state.project.tracks.length % COLORS.length]);
      track.regions.push({
        id: uid("region"), kind: "audio", trackId: track.id, name: "Microphone Take",
        startBeat: Math.round(recordingStartBeat * 4) / 4,
        duration: Math.max(0.25, decoded.duration * state.project.tempo / 60),
        assetId: id, assetName: "Microphone Take", peaks, sourceOffset: 0
      });
      state.project.tracks.push(track);
      state.selectedTrackId = track.id;
      saveProject();
      renderAll();
      showToast("Aufnahme hinzugefügt.");
      setAudioStatus("TAKE CAPTURED");
    } catch (_) {
      showToast("Aufnahme wurde erstellt, konnte aber nicht dekodiert werden.");
      setAudioStatus("RECORDING DECODE ERROR");
    }
  }

  function selectedTrack() {
    return state.project.tracks.find((track) => track.id === state.selectedTrackId) || state.project.tracks[0] || null;
  }

  function ensureMidiRegion(track) {
    if (!track || track.type === "audio") return null;
    let region = track.regions.find((item) => item.id === selectedRegionId && item.kind === "midi");
    if (!region) region = track.regions.find((item) => item.kind === "midi");
    if (!region) {
      region = makeRegion(track, "MIDI Region", [], 0, 16);
      track.regions.push(region);
      selectedRegionId = region.id;
      saveProject();
    }
    selectedRegionId = region.id;
    return region;
  }

  function switchView(view) {
    state.view = view;
    document.querySelectorAll(".view-tab").forEach((button) => button.classList.toggle("active", button.dataset.view === view));
    document.querySelectorAll(".view-panel").forEach((panel) => panel.classList.remove("active"));
    const panel = view === "arrange" ? $("#arrange-view") : view === "edit" ? $("#edit-view") : $("#mixer-view");
    panel.classList.add("active");
    if (view === "edit") renderPianoRoll();
    if (view === "mixer") renderMixer();
  }

  function formatTrackType(track) {
    if (track.instrument === "drums") return "DRUM MACHINE";
    if (track.instrument === "audio") return "AUDIO";
    return (track.instrument || "SYNTH").toUpperCase() + " INSTRUMENT";
  }

  function renderArrangement() {
    const beatWidth = 40 * state.zoom;
    const totalBeats = Math.max(64, Math.ceil((midiEndBeat() + 8) / 16) * 16);
    const timelineWidth = totalBeats * beatWidth;
    document.documentElement.style.setProperty("--sidebar", SIDEBAR + "px");
    document.documentElement.style.setProperty("--beat", beatWidth + "px");
    document.documentElement.style.setProperty("--bar", beatWidth * 4 + "px");
    document.documentElement.style.setProperty("--timeline-width", timelineWidth + "px");
    $("#timeline-inner").style.width = (SIDEBAR + timelineWidth) + "px";
    $("#ruler").style.width = timelineWidth + "px";
    $("#track-rows").style.width = (SIDEBAR + timelineWidth) + "px";
    $("#ruler").innerHTML = "";
    for (let bar = 0; bar < totalBeats / 4; bar += 1) {
      const marker = document.createElement("div");
      marker.className = "bar-mark";
      marker.style.left = (bar * 4 * beatWidth) + "px";
      marker.style.width = (4 * beatWidth) + "px";
      marker.innerHTML = "<span>" + String(bar + 1).padStart(2, "0") + "</span><small>BAR</small>";
      $("#ruler").appendChild(marker);
    }
    const rows = $("#track-rows");
    rows.innerHTML = "";
    state.project.tracks.forEach((track) => {
      const row = document.createElement("div");
      row.className = "track-row";
      row.style.gridTemplateColumns = SIDEBAR + "px " + timelineWidth + "px";
      const head = document.createElement("div");
      head.className = "track-head";
      head.style.setProperty("--track-color", track.color);
      head.innerHTML =
        '<div class="track-topline"><span class="track-color"></span><input class="track-title" aria-label="Track name" value="' + escapeHtml(track.name) + '"><span class="track-kind">' + (track.instrument === "drums" ? "DRM" : track.instrument === "audio" ? "AUD" : "MID") + '</span></div>' +
        '<div class="track-actions"><button class="mini-toggle ' + (track.muted ? "active" : "") + '" data-action="mute" title="Mute">M</button><button class="mini-toggle ' + (track.solo ? "solo-active" : "") + '" data-action="solo" title="Solo">S</button><input class="track-mini-slider" data-action="volume" aria-label="Track volume" type="range" min="0" max="1.2" step="0.01" value="' + track.volume + '"><input class="track-pan" data-action="pan" aria-label="Track pan" title="Pan" type="range" min="-1" max="1" step="0.01" value="' + track.pan + '"></div>';
      const titleInput = head.querySelector(".track-title");
      titleInput.addEventListener("change", () => {
        track.name = titleInput.value.trim() || "Untitled Track";
        saveProject();
        if (state.view === "edit") renderPianoRoll();
        if (state.view === "mixer") renderMixer();
      });
      head.querySelectorAll("[data-action]").forEach((control) => {
        const action = control.dataset.action;
        if (action === "mute" || action === "solo") {
          control.addEventListener("click", () => {
            track[action === "mute" ? "muted" : "solo"] = !track[action === "mute" ? "muted" : "solo"];
            saveProject();
            syncTrackNodes();
            renderArrangement();
          });
        } else {
          control.addEventListener("input", () => {
            track[action] = Number(control.value);
            saveProject();
            syncTrackNodes();
          });
        }
      });
      head.addEventListener("click", (event) => {
        if (event.target.closest("button,input")) return;
        state.selectedTrackId = track.id;
      });
      const lane = document.createElement("div");
      lane.className = "track-lane";
      lane.style.width = timelineWidth + "px";
      lane.addEventListener("dblclick", (event) => {
        if (event.target.closest(".region")) return;
        if (track.type === "audio") {
          $("#audio-file").click();
          return;
        }
        const rect = lane.getBoundingClientRect();
        const beat = Math.max(0, Math.round(((event.clientX - rect.left) / beatWidth) * 4) / 4);
        const region = makeRegion(track, "MIDI Region", [], beat, 4);
        track.regions.push(region);
        selectedRegionId = region.id;
        state.selectedTrackId = track.id;
        saveProject();
        renderAll();
      });
      track.regions.forEach((region) => {
        const clip = document.createElement("div");
        clip.className = "region" + (selectedRegionId === region.id ? " selected" : "");
        clip.style.setProperty("--region-color", track.color);
        clip.style.left = (region.startBeat * beatWidth + 3) + "px";
        clip.style.width = Math.max(16, region.duration * beatWidth - 6) + "px";
        clip.innerHTML = '<span class="region-name">' + escapeHtml(region.name || "Region") + '</span><span class="region-subtitle">' +
          (region.kind === "audio" ? "AUDIO · " + Number(region.duration * 60 / state.project.tempo).toFixed(1) + " SEC" : region.notes.length + " NOTES · MIDI") +
          '</span>';
        if (region.kind === "audio") {
          const wave = document.createElement("div");
          wave.className = "audio-wave";
          (region.peaks || []).slice(0, 96).forEach((peak) => {
            const bar = document.createElement("i");
            bar.style.height = Math.max(4, Number(peak) * 25) + "px";
            wave.appendChild(bar);
          });
          clip.appendChild(wave);
        } else {
          const preview = document.createElement("div");
          preview.className = "note-preview";
          region.notes.slice(0, 45).forEach((note) => {
            const noteBar = document.createElement("i");
            noteBar.style.height = (5 + (note.pitch % 12) * 1.8) + "px";
            preview.appendChild(noteBar);
          });
          clip.appendChild(preview);
        }
        const handle = document.createElement("span");
        handle.className = "region-handle";
        clip.appendChild(handle);
        let drag = null;
        clip.addEventListener("pointerdown", (event) => {
          if (event.button !== undefined && event.button !== 0) return;
          event.stopPropagation();
          state.selectedTrackId = track.id;
          selectedRegionId = region.id;
          drag = {
            x: event.clientX,
            start: region.startBeat,
            duration: region.duration,
            resize: event.target.classList.contains("region-handle")
          };
          clip.setPointerCapture(event.pointerId);
        });
        clip.addEventListener("pointermove", (event) => {
          if (!drag) return;
          const delta = Math.round(((event.clientX - drag.x) / beatWidth) * 4) / 4;
          if (drag.resize) {
            region.duration = Math.max(0.25, drag.duration + delta);
            clip.style.width = Math.max(16, region.duration * beatWidth - 6) + "px";
          } else {
            region.startBeat = Math.max(0, Math.round((drag.start + delta) * 4) / 4);
            clip.style.left = (region.startBeat * beatWidth + 3) + "px";
          }
        });
        const finishDrag = () => {
          if (!drag) return;
          drag = null;
          saveProject();
          renderArrangement();
        };
        clip.addEventListener("pointerup", finishDrag);
        clip.addEventListener("pointercancel", finishDrag);
        clip.addEventListener("dblclick", (event) => {
          event.stopPropagation();
          state.selectedTrackId = track.id;
          selectedRegionId = region.id;
          if (region.kind === "midi") switchView("edit");
          else showToast("Audio clip ausgewählt. Ziehe es im Arrangement, um es zu verschieben.");
        });
        lane.appendChild(clip);
      });
      row.appendChild(head);
      row.appendChild(lane);
      rows.appendChild(row);
    });
    $("#track-count").textContent = state.project.tracks.length + " TRACKS";
    renderPlayhead();
  }

  function noteName(pitch) {
    const names = ["C", "C♯", "D", "D♯", "E", "F", "F♯", "G", "G♯", "A", "A♯", "B"];
    return names[pitch % 12] + (Math.floor(pitch / 12) - 1);
  }

  function renderPianoRoll() {
    const track = selectedTrack();
    const root = $("#piano-roll");
    if (!track || track.type === "audio") {
      root.innerHTML = '<div class="empty-state"><h2>Audio track selected</h2><p>Wähle einen MIDI-Instrument-Track links im Arrangement, um Noten zu bearbeiten.</p><button class="button button-accent" id="create-midi-track">＋ Create MIDI Track</button></div>';
      const button = $("#create-midi-track");
      if (button) button.addEventListener("click", () => addTrack("keys"));
      return;
    }
    const region = ensureMidiRegion(track);
    root.style.setProperty("--track-color", track.color);
    $("#editing-track-name").textContent = track.name;
    const high = 72;
    const low = 61;
    let html = '<div class="piano-grid-wrap"><div class="piano-ruler"><span>NOTE</span>';
    for (let step = 0; step < 16; step += 1) html += "<span>" + (step % 4 === 0 ? (step / 4 + 1) : "·") + "</span>";
    html += "</div>";
    for (let pitch = high; pitch >= low; pitch -= 1) {
      html += '<div class="piano-row"><div class="piano-key ' + (pitch % 12 === 0 ? "root" : "") + '">' + noteName(pitch) + "</div>";
      for (let step = 0; step < 16; step += 1) {
        const active = region.notes.some((note) => note.pitch === pitch && Math.round(note.startBeat * 4) === step);
        html += '<button class="note-cell ' + (active ? "active" : "") + '" data-pitch="' + pitch + '" data-step="' + step + '" aria-label="Note ' + noteName(pitch) + ' step ' + (step + 1) + '"></button>';
      }
      html += "</div>";
    }
    html += '<div class="piano-keyboard"><span></span>';
    for (let step = 0; step < 16; step += 1) html += '<button data-key-pitch="' + (60 + (step % 12)) + '" class="' + ([1, 3, 6, 8, 10].includes(step % 12) ? "black-key" : "") + '">' + (step % 4 === 0 ? noteName(60 + (step % 12)) : "♪") + "</button>";
    html += "</div></div>";
    root.innerHTML = html;
    root.querySelectorAll(".note-cell").forEach((cell) => {
      cell.addEventListener("click", () => {
        const pitch = Number(cell.dataset.pitch);
        const step = Number(cell.dataset.step);
        const index = region.notes.findIndex((note) => note.pitch === pitch && Math.round(note.startBeat * 4) === step);
        if (index >= 0) region.notes.splice(index, 1);
        else region.notes.push(makeNote(pitch, step / 4, 0.22, 96));
        region.notes.sort((a, b) => a.startBeat - b.startBeat);
        saveProject();
        renderPianoRoll();
      });
    });
    root.querySelectorAll("[data-key-pitch]").forEach((key) => {
      key.addEventListener("click", () => previewNote(track, Number(key.dataset.keyPitch)));
    });
  }

  function renderMixer() {
    const root = $("#mixer-channels");
    root.innerHTML = "";
    state.project.tracks.forEach((track) => {
      const strip = document.createElement("div");
      strip.className = "channel-strip";
      strip.style.setProperty("--track-color", track.color);
      strip.innerHTML =
        '<div class="channel-color"></div><div class="channel-name">' + escapeHtml(track.name) + '</div><div class="channel-kind">' + formatTrackType(track) + '</div>' +
        '<div class="channel-meter"><i data-meter="' + track.id + '"></i></div>' +
        '<div class="fader-wrap"><input data-mix="volume" type="range" min="0" max="1.2" step="0.01" value="' + track.volume + '" aria-label="' + escapeHtml(track.name) + ' volume"><span class="fader-value">' + Math.round(track.volume * 100) + '</span></div>' +
        '<label class="pan-control">L <input data-mix="pan" type="range" min="-1" max="1" step="0.01" value="' + track.pan + '"> R</label>' +
        '<div class="channel-buttons"><button class="mini-toggle ' + (track.muted ? "active" : "") + '" data-mix-toggle="muted">M</button><button class="mini-toggle ' + (track.solo ? "solo-active" : "") + '" data-mix-toggle="solo">S</button></div>' +
        '<div class="channel-fx"><label>FILTER <input data-fx="cutoff" type="range" min="200" max="18000" step="100" value="' + track.effects.cutoff + '"></label>' +
        '<label>REVERB <input data-fx="reverb" type="range" min="0" max="0.8" step="0.01" value="' + track.effects.reverb + '"></label>' +
        '<label>DELAY <input data-fx="delay" type="range" min="0" max="0.7" step="0.01" value="' + track.effects.delay + '"></label></div>';
      strip.querySelectorAll("[data-mix]").forEach((control) => {
        control.addEventListener("input", () => {
          track[control.dataset.mix] = Number(control.value);
          if (control.dataset.mix === "volume") strip.querySelector(".fader-value").textContent = Math.round(track.volume * 100);
          syncTrackNodes();
          saveProject();
        });
      });
      strip.querySelectorAll("[data-fx]").forEach((control) => {
        control.addEventListener("input", () => {
          track.effects[control.dataset.fx] = Number(control.value);
          syncTrackNodes();
          saveProject();
        });
      });
      strip.querySelectorAll("[data-mix-toggle]").forEach((button) => {
        button.addEventListener("click", () => {
          const key = button.dataset.mixToggle;
          track[key] = !track[key];
          saveProject();
          syncTrackNodes();
          renderMixer();
        });
      });
      root.appendChild(strip);
    });
    const master = document.createElement("div");
    master.className = "channel-strip master-strip";
    master.innerHTML = '<div class="channel-color" style="background:var(--accent)"></div><div class="channel-name">Stereo Out</div><div class="channel-kind">MASTER BUS</div><div class="channel-meter"><i id="mixer-master-meter"></i></div><div class="fader-wrap"><input id="mixer-master-volume" type="range" min="0" max="1" step="0.01" value="' + state.project.masterVolume + '" aria-label="Master volume"><span class="fader-value">' + Math.round(state.project.masterVolume * 100) + '</span></div><span class="muted-copy">Stereo · Limiter</span>';
    master.querySelector("input").addEventListener("input", (event) => {
      state.project.masterVolume = Number(event.target.value);
      master.querySelector(".fader-value").textContent = Math.round(state.project.masterVolume * 100);
      if (masterGain) masterGain.gain.value = state.project.masterVolume;
      $("#master-volume").value = state.project.masterVolume;
      saveProject();
    });
    root.appendChild(master);
  }

  function renderPlayhead() {
    const beatWidth = 40 * state.zoom;
    $("#playhead").style.left = (SIDEBAR + state.playhead * beatWidth) + "px";
    updatePositionDisplay();
  }

  function renderAll() {
    $("#project-name").value = state.project.name || "Untitled Session";
    $("#tempo").value = state.project.tempo;
    $("#metronome").checked = !!state.project.metronomeEnabled;
    $("#master-volume").value = state.project.masterVolume;
    $("#loop").classList.toggle("active", state.loop);
    $("#zoom-label").textContent = Math.round(state.zoom * 100) + "%";
    renderArrangement();
    if (state.view === "edit") renderPianoRoll();
    if (state.view === "mixer") renderMixer();
    updateTransportButtons();
    updatePositionDisplay();
  }

  function addTrack(instrument) {
    const kind = instrument || $("#track-kind").value || "keys";
    const names = { keys: "Synth", bass: "Bass", pad: "Pad", drums: "Drums", audio: "Audio" };
    const track = makeTrack((names[kind] || "Track") + " " + (state.project.tracks.length + 1), kind, COLORS[state.project.tracks.length % COLORS.length]);
    if (kind !== "audio") {
      const region = makeRegion(track, "MIDI Region", [], Math.floor(state.playhead / 4) * 4, 16);
      track.regions.push(region);
      selectedRegionId = region.id;
    }
    state.project.tracks.push(track);
    state.selectedTrackId = track.id;
    saveProject();
    renderAll();
    showToast(track.name + " hinzugefügt.");
  }

  async function exportWav() {
    const button = $("#export-wav");
    button.disabled = true;
    button.textContent = "Rendering…";
    try {
      if (typeof OfflineAudioContext === "undefined" && typeof webkitOfflineAudioContext === "undefined") {
        throw new Error("WAV-Export benötigt OfflineAudioContext, das dieser Browser nicht anbietet.");
      }
      const Offline = window.OfflineAudioContext || window.webkitOfflineAudioContext;
      const tempo = state.project.tempo;
      const endBeat = midiEndBeat();
      const sampleRate = 44100;
      const duration = Math.min(300, endBeat * 60 / tempo + 2);
      const offline = new Offline(2, Math.ceil(duration * sampleRate), sampleRate);
      const master = offline.createGain();
      const limiter = offline.createDynamicsCompressor();
      master.gain.value = state.project.masterVolume;
      limiter.threshold.value = -3;
      limiter.ratio.value = 18;
      master.connect(limiter);
      limiter.connect(offline.destination);
      const hasSolo = state.project.tracks.some((track) => track.solo);
      for (const track of state.project.tracks) {
        const nodes = makeTrackNodes(offline, track, master);
        applyTrackSettings(nodes, track, !track.muted && (!hasSolo || track.solo));
        for (const region of track.regions) {
          if (region.kind === "audio" && region.assetId) {
            let buffer = decodedAssets.get(region.assetId);
            if (!buffer) {
              const asset = await loadAsset(region.assetId);
              if (!asset) continue;
              buffer = await offline.decodeAudioData(await asset.blob.arrayBuffer());
              decodedAssets.set(region.assetId, buffer);
            }
            const source = offline.createBufferSource();
            source.buffer = buffer;
            source.connect(nodes.input);
            const offset = region.sourceOffset || 0;
            const start = region.startBeat * 60 / tempo;
            const playDuration = Math.min(region.duration * 60 / tempo, buffer.duration - offset);
            if (playDuration > 0) source.start(start, offset, playDuration);
          } else {
            for (const note of region.notes) {
              const when = (region.startBeat + note.startBeat) * 60 / tempo;
              if (when < 0 || when > duration) continue;
              scheduleSynth(offline, nodes, track, note.pitch, Math.max(0.035, note.duration * 60 / tempo), when, note.velocity);
            }
          }
        }
      }
      const rendered = await offline.startRendering();
      const blob = encodeWav(rendered);
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = (state.project.name || "Synthissity-Session").replace(/[^\w\-]+/g, "-") + ".wav";
      anchor.click();
      URL.revokeObjectURL(url);
      showToast("Stereo-WAV wurde exportiert.");
      setAudioStatus("WAV EXPORT COMPLETE");
    } catch (error) {
      showToast(error.message || "WAV-Export fehlgeschlagen.");
    } finally {
      button.disabled = false;
      button.innerHTML = 'Export WAV <span>↗</span>';
    }
  }

  function encodeWav(audioBuffer) {
    const channels = Math.min(2, audioBuffer.numberOfChannels);
    const frames = audioBuffer.length;
    const bytesPerSample = 2;
    const buffer = new ArrayBuffer(44 + frames * channels * bytesPerSample);
    const view = new DataView(buffer);
    function writeString(offset, value) {
      for (let i = 0; i < value.length; i += 1) view.setUint8(offset + i, value.charCodeAt(i));
    }
    writeString(0, "RIFF");
    view.setUint32(4, 36 + frames * channels * bytesPerSample, true);
    writeString(8, "WAVE");
    writeString(12, "fmt ");
    view.setUint32(16, 16, true);
    view.setUint16(20, 1, true);
    view.setUint16(22, channels, true);
    view.setUint32(24, audioBuffer.sampleRate, true);
    view.setUint32(28, audioBuffer.sampleRate * channels * bytesPerSample, true);
    view.setUint16(32, channels * bytesPerSample, true);
    view.setUint16(34, 16, true);
    writeString(36, "data");
    view.setUint32(40, frames * channels * bytesPerSample, true);
    const channelData = [];
    for (let channel = 0; channel < channels; channel += 1) channelData.push(audioBuffer.getChannelData(channel));
    let offset = 44;
    for (let i = 0; i < frames; i += 1) {
      for (let channel = 0; channel < channels; channel += 1) {
        const sample = Math.max(-1, Math.min(1, channelData[channel][i]));
        view.setInt16(offset, sample < 0 ? sample * 32768 : sample * 32767, true);
        offset += 2;
      }
    }
    return new Blob([buffer], { type: "audio/wav" });
  }

  function bindEvents() {
    document.querySelectorAll(".view-tab").forEach((button) => button.addEventListener("click", () => switchView(button.dataset.view)));
    $("#play").addEventListener("click", togglePlayback);
    $("#stop").addEventListener("click", () => { if (state.recording) stopRecording(); stopPlayback(true); });
    $("#record").addEventListener("click", () => {
      if (state.recording) stopRecording();
      else startRecording();
    });
    $("#loop").addEventListener("click", () => {
      state.loop = !state.loop;
      $("#loop").classList.toggle("active", state.loop);
      showToast(state.loop ? "Loop: 1–5 Bars" : "Loop ausgeschaltet");
    });
    $("#tempo").addEventListener("change", async (event) => {
      const next = Math.max(40, Math.min(240, Number(event.target.value) || 120));
      const wasPlaying = state.playing;
      const beat = currentBeat();
      state.project.tempo = next;
      saveProject();
      if (wasPlaying) await playFromBeat(beat);
      $("#tempo").value = next;
    });
    $("#tempo-down").addEventListener("click", () => changeTempo(-1));
    $("#tempo-up").addEventListener("click", () => changeTempo(1));
    $("#metronome").addEventListener("change", (event) => {
      state.project.metronomeEnabled = event.target.checked;
      saveProject();
      showToast(event.target.checked ? "Metronom aktiviert" : "Metronom deaktiviert");
    });
    $("#master-volume").addEventListener("input", (event) => {
      state.project.masterVolume = Number(event.target.value);
      if (masterGain) masterGain.gain.value = state.project.masterVolume;
      saveProject();
    });
    $("#project-name").addEventListener("change", (event) => {
      state.project.name = event.target.value.trim() || "Untitled Session";
      saveProject();
    });
    $("#add-track").addEventListener("click", () => addTrack());
    $("#import-audio").addEventListener("click", () => $("#audio-file").click());
    $("#audio-file").addEventListener("change", async (event) => {
      await importAudioFile(event.target.files && event.target.files[0]);
      event.target.value = "";
    });
    $("#export-wav").addEventListener("click", exportWav);
    $("#zoom-in").addEventListener("click", () => {
      state.zoom = Math.min(2.5, state.zoom + 0.15);
      $("#zoom-label").textContent = Math.round(state.zoom * 100) + "%";
      renderArrangement();
    });
    $("#zoom-out").addEventListener("click", () => {
      state.zoom = Math.max(0.55, state.zoom - 0.15);
      $("#zoom-label").textContent = Math.round(state.zoom * 100) + "%";
      renderArrangement();
    });
    $("#add-note-row").addEventListener("click", () => {
      const track = selectedTrack();
      const region = ensureMidiRegion(track);
      if (!region) return;
      region.notes.push(makeNote(64, Math.max(0, Math.floor((state.playhead - region.startBeat) * 4) / 4), 0.5, 100));
      saveProject();
      renderPianoRoll();
    });
    $("#play-selected-note").addEventListener("click", () => {
      const track = selectedTrack();
      const region = ensureMidiRegion(track);
      if (track && region && region.notes.length) previewNote(track, region.notes[0].pitch);
      else if (track) previewNote(track, track.instrument === "bass" ? 36 : 60);
    });
    $("#timeline-scroll").addEventListener("click", (event) => {
      if (event.target.closest(".region") || event.target.closest(".track-head")) return;
      const rect = $("#timeline-scroll").getBoundingClientRect();
      const x = event.clientX - rect.left + $("#timeline-scroll").scrollLeft - SIDEBAR;
      if (x >= 0) {
        state.playhead = Math.max(0, x / (40 * state.zoom));
        renderPlayhead();
        if (state.playing) playFromBeat(state.playhead);
      }
    });
    document.addEventListener("keydown", (event) => {
      if (event.target.matches("input,textarea,select")) return;
      if (event.code === "Space") {
        event.preventDefault();
        togglePlayback();
      }
      if (event.key.toLowerCase() === "m" && state.view === "arrange") {
        const track = selectedTrack();
        if (track) {
          track.muted = !track.muted;
          saveProject();
          syncTrackNodes();
          renderArrangement();
        }
      }
    });
  }

  function changeTempo(delta) {
    const input = $("#tempo");
    const next = Math.max(40, Math.min(240, Number(input.value) + delta));
    input.value = next;
    input.dispatchEvent(new Event("change"));
  }

  function init() {
    state.project = restoreProject();
    state.loop = true;
    bindEvents();
    renderAll();
    if ("serviceWorker" in navigator && (location.protocol === "https:" || location.hostname === "localhost")) {
      navigator.serviceWorker.register("./sw.js").catch(() => {});
    }
    if (!("indexedDB" in window)) {
      showToast("Hinweis: Dieser Browser speichert importierte Audiodateien nicht dauerhaft.");
    }
    if ("serviceWorker" in navigator && (location.protocol === "https:" || location.hostname === "localhost")) {
      navigator.serviceWorker.register("./sw.js").catch(() => {});
    }
  }

  document.addEventListener("DOMContentLoaded", init);
})();
