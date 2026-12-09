// TokoAgent runtime — a browser agent-network runtime for the Open Agentic
// Web MVP profile: validates a published data-only network definition,
// runs its front agent with delegation to specialist agents, optionally
// calls a visitor-supplied OpenAI-compatible LLM (BYOK), and can load a
// peer site's published network after explicit consent. No server, no key
// required: deterministic local tools keep the demo free for judges.
(function (global) {
  'use strict';

  var LIMITS = { maxAgents: 32, maxDepth: 4, maxCalls: 24 };

  function validateNetwork(net) {
    var errors = [];
    if (!net || typeof net !== 'object') return ['network is not an object'];
    if (!net.metadata || !net.metadata.name) errors.push('metadata.name missing');
    if (!net.metadata || !net.metadata.front_agent) errors.push('metadata.front_agent missing');
    if (!Array.isArray(net.tools) || !net.tools.length) errors.push('tools[] missing or empty');
    if (Array.isArray(net.tools) && net.tools.length > LIMITS.maxAgents)
      errors.push('too many agents (>' + LIMITS.maxAgents + ')');
    var names = {};
    (net.tools || []).forEach(function (t) {
      if (!t.name) errors.push('agent without name');
      else if (names[t.name]) errors.push('duplicate agent name: ' + t.name);
      names[t.name] = true;
      if (!t.function || !t.function.description)
        errors.push('agent ' + t.name + ' missing function.description');
    });
    (net.tools || []).forEach(function (t) {
      (t.tools || []).forEach(function (ref) {
        if (typeof ref === 'string' && !names[ref] && !/^https:\/\//.test(ref))
          errors.push('agent ' + t.name + ' references unknown agent: ' + ref);
      });
    });
    if (net.metadata && net.metadata.front_agent && !names[net.metadata.front_agent])
      errors.push('front_agent not found in tools: ' + net.metadata.front_agent);
    return errors;
  }

  function validateManifest(m) {
    var errors = [];
    if (!m || typeof m !== 'object') return ['manifest is not an object'];
    if (!Array.isArray(m.networks) || !m.networks.length) errors.push('networks[] missing');
    (m.networks || []).forEach(function (n) {
      if (!n.name) errors.push('network entry missing name');
      if (!n.definition) errors.push('network ' + (n.name || '?') + ' missing definition URL');
      if (!n.front_agent) errors.push('network ' + (n.name || '?') + ' missing front_agent');
    });
    return errors;
  }

  // ---- Local deterministic specialist tools (grounded, no hallucination) ----
  function parseNumber(text, fallback) {
    var m = String(text).replace(/[.,](?=\d{3}\b)/g, '').match(/-?\d+(?:[.,]\d+)?/);
    return m ? parseFloat(m[0].replace(',', '.')) : fallback;
  }
  function idr(n) { return 'Rp' + Math.round(n).toLocaleString('id-ID'); }

  var LOCAL_AGENTS = {
    pricing_agent: function (input) {
      var cost = parseNumber(input, NaN);
      if (!isFinite(cost) || cost <= 0)
        return 'Tell me your cost per item, e.g. "price: cost 8000, margin 40%".';
      var marginMatch = String(input).match(/(\d+(?:[.,]\d+)?)\s*%/);
      var margin = marginMatch ? parseFloat(marginMatch[1].replace(',', '.')) : 30;
      if (margin >= 100) return 'Margin must be below 100% for a selling price.';
      var price = cost / (1 - margin / 100);
      var rounded = Math.ceil(price / 500) * 500;
      return 'Cost ' + idr(cost) + ' at ' + margin + '% margin → sell at ' + idr(price) +
        ' (rounded shelf price ' + idr(rounded) + ', profit ' + idr(rounded - cost) + '/item).';
    },
    stock_agent: function (input) {
      var nums = String(input).match(/\d+(?:[.,]\d+)?/g) || [];
      if (nums.length < 2)
        return 'Tell me stock and daily sales, e.g. "stock 120, sells 15 per day".';
      var stock = parseFloat(nums[0]), perDay = parseFloat(nums[1]);
      if (perDay <= 0) return 'Daily sales must be above zero.';
      var days = stock / perDay;
      var reorder = Math.max(0, Math.ceil(perDay * 3 - stock));
      return 'Stock ' + stock + ' at ' + perDay + '/day lasts ~' + days.toFixed(1) +
        ' days. ' + (days <= 3
          ? 'Reorder now: at least ' + reorder + ' units to cover 3 days of buffer.'
          : 'No reorder needed yet; check again in ' + Math.max(1, Math.floor(days - 3)) + ' days.');
    },
    copy_agent: function (input) {
      var product = String(input).replace(/^(caption|copy|promo|write)\s*:?\s*/i, '').trim() || 'your product';
      return 'Caption draft for "' + product + '":\n' +
        '✨ ' + product + ' — fresh, honest quality, fair price.\n' +
        'Order today, ships fast. DM us to grab yours before stock runs out! 🛍️\n' +
        '#UMKM #ShopLocal #' + product.replace(/[^A-Za-z0-9 ]/g, '').split(' ')
          .filter(Boolean).map(function (w) { return w[0].toUpperCase() + w.slice(1); }).join('');
    }
  };

  var ROUTES = [
    { agent: 'pricing_agent', words: ['price', 'pricing', 'margin', 'cost', 'harga', 'modal', 'untung'] },
    { agent: 'stock_agent',   words: ['stock', 'inventory', 'reorder', 'stok', 'gudang', 'habis'] },
    { agent: 'copy_agent',    words: ['caption', 'copy', 'promo', 'post', 'instagram', 'tulis'] }
  ];

  function route(message) {
    var text = String(message).toLowerCase();
    var best = null, bestScore = 0;
    ROUTES.forEach(function (r) {
      var score = r.words.filter(function (w) { return text.indexOf(w) !== -1; }).length;
      if (score > bestScore) { bestScore = score; best = r.agent; }
    });
    return best; // null → front agent answers with guidance
  }

  // Run one user message through the network. Returns {reply, trace[]}.
  function runLocal(network, message) {
    var errors = validateNetwork(network);
    if (errors.length) return { reply: 'Invalid network: ' + errors.join('; '), trace: [] };
    var front = network.metadata.front_agent;
    var target = route(message);
    var trace = [{ from: 'user', to: front, note: 'message received' }];
    if (!target || !LOCAL_AGENTS[target]) {
      trace.push({ from: front, to: 'user', note: 'no specialist matched; guidance reply' });
      return {
        reply: 'I coordinate three specialists for small sellers. Try:\n' +
          '• "price: cost 8000, margin 40%"\n• "stock 120, sells 15 per day"\n' +
          '• "caption: homemade sambal 200ml"',
        trace: trace
      };
    }
    trace.push({ from: front, to: target, note: 'delegated by intent routing' });
    var reply = LOCAL_AGENTS[target](message);
    trace.push({ from: target, to: front, note: 'grounded tool result' });
    trace.push({ from: front, to: 'user', note: 'final answer' });
    return { reply: reply, trace: trace };
  }

  // Optional BYOK: call an OpenAI-compatible endpoint with the visitor's key.
  // The key stays in the browser tab and is never sent anywhere else.
  function runWithLLM(network, message, config, fetchFn) {
    var front = network.tools.filter(function (t) {
      return t.name === network.metadata.front_agent;
    })[0];
    var body = {
      model: config.model,
      messages: [
        { role: 'system', content: (front && front.instructions) || 'You are a helpful agent.' },
        { role: 'user', content: message }
      ]
    };
    return fetchFn(config.baseUrl.replace(/\/$/, '') + '/chat/completions', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Authorization': 'Bearer ' + config.apiKey },
      body: JSON.stringify(body)
    }).then(function (res) {
      if (!res.ok) throw new Error('LLM endpoint returned HTTP ' + res.status);
      return res.json();
    }).then(function (data) {
      var text = data.choices && data.choices[0] && data.choices[0].message &&
        data.choices[0].message.content;
      if (!text) throw new Error('LLM response had no message content');
      return { reply: text, trace: [{ from: 'front_agent', to: 'llm', note: 'BYOK model call' }] };
    });
  }

  // Peer loading: fetch another site's manifest only after consent (UI layer),
  // validate it, and fail closed on anything malformed.
  function loadPeer(manifestUrl, fetchFn) {
    if (!/^https:\/\//.test(manifestUrl))
      return Promise.reject(new Error('Peer manifest must be an https URL'));
    return fetchFn(manifestUrl).then(function (res) {
      if (!res.ok) throw new Error('Peer manifest HTTP ' + res.status);
      return res.json();
    }).then(function (manifest) {
      var errors = validateManifest(manifest);
      if (errors.length) throw new Error('Invalid peer manifest: ' + errors.join('; '));
      return manifest;
    });
  }

  var api = {
    LIMITS: LIMITS, validateNetwork: validateNetwork, validateManifest: validateManifest,
    route: route, runLocal: runLocal, runWithLLM: runWithLLM, loadPeer: loadPeer,
    LOCAL_AGENTS: LOCAL_AGENTS
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  global.TokoAgentRuntime = api;
})(typeof window !== 'undefined' ? window : globalThis);
