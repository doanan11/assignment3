/* ============================================================
   意见领袖 · 交互逻辑
   ============================================================ */
(function () {
  "use strict";

  var $ = function (sel, ctx) { return (ctx || document).querySelector(sel); };
  var $$ = function (sel, ctx) { return Array.prototype.slice.call((ctx || document).querySelectorAll(sel)); };
  var reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  /* ---------- 滚动进度 & 顶栏 ---------- */
  var topbar = $("#topbar");
  var progressBar = $("#progressBar");

  function onScroll() {
    var doc = document.documentElement;
    var max = doc.scrollHeight - doc.clientHeight;
    var p = max > 0 ? doc.scrollTop / max : 0;
    progressBar.style.transform = "scaleX(" + p + ")";
    topbar.classList.toggle("is-scrolled", doc.scrollTop > 40);
  }
  document.addEventListener("scroll", onScroll, { passive: true });
  onScroll();

  /* ---------- 章节导航高亮 ---------- */
  var navLinks = $$(".nav a");
  var sections = $$("main section[id]");
  if ("IntersectionObserver" in window) {
    var navObserver = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (!entry.isIntersecting) return;
        navLinks.forEach(function (link) {
          link.classList.toggle("is-active", link.getAttribute("href") === "#" + entry.target.id);
        });
      });
    }, { rootMargin: "-45% 0px -50% 0px" });
    sections.forEach(function (s) { navObserver.observe(s); });
  }

  /* ---------- 入场动画 ---------- */
  var revealItems = $$("[data-reveal]");
  if ("IntersectionObserver" in window && !reduceMotion) {
    var revealObserver = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (entry.isIntersecting) {
          entry.target.classList.add("in");
          revealObserver.unobserve(entry.target);
        }
      });
    }, { threshold: 0.12, rootMargin: "0px 0px -6% 0px" });
    revealItems.forEach(function (el) { revealObserver.observe(el); });
  } else {
    revealItems.forEach(function (el) { el.classList.add("in"); });
  }

  /* ---------- 首屏粒子网络 ---------- */
  (function heroNetwork() {
    var canvas = $("#heroCanvas");
    if (!canvas) return;
    var ctx = canvas.getContext("2d");
    var W = 0, H = 0, DPR = 1, nodes = [], raf = null;

    function buildNodes() {
      var count = Math.max(36, Math.min(88, Math.round((W * H) / 20000)));
      nodes = [];
      for (var i = 0; i < count; i++) {
        nodes.push({
          x: Math.random() * W,
          y: Math.random() * H,
          vx: (Math.random() - 0.5) * 0.16,
          vy: (Math.random() - 0.5) * 0.16,
          r: Math.random() * 1.2 + 0.9,
          leader: false
        });
      }
      var leaders = [0, Math.floor(count / 2), count - 1];
      leaders.forEach(function (idx) {
        if (nodes[idx]) { nodes[idx].leader = true; nodes[idx].r = 2.6; }
      });
    }

    function resize() {
      DPR = Math.min(window.devicePixelRatio || 1, 2);
      W = canvas.clientWidth;
      H = canvas.clientHeight;
      canvas.width = Math.round(W * DPR);
      canvas.height = Math.round(H * DPR);
      ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
      buildNodes();
      if (reduceMotion) drawFrame();
    }

    function drawFrame() {
      ctx.clearRect(0, 0, W, H);

      for (var i = 0; i < nodes.length; i++) {
        for (var j = i + 1; j < nodes.length; j++) {
          var dx = nodes[i].x - nodes[j].x;
          var dy = nodes[i].y - nodes[j].y;
          var dist = Math.sqrt(dx * dx + dy * dy);
          if (dist > 150) continue;
          var hot = nodes[i].leader || nodes[j].leader;
          ctx.strokeStyle = hot
            ? "rgba(233, 185, 104, " + (0.16 * (1 - dist / 150)).toFixed(3) + ")"
            : "rgba(233, 230, 223, " + (0.07 * (1 - dist / 150)).toFixed(3) + ")";
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.moveTo(nodes[i].x, nodes[i].y);
          ctx.lineTo(nodes[j].x, nodes[j].y);
          ctx.stroke();
        }
      }

      for (var k = 0; k < nodes.length; k++) {
        var n = nodes[k];
        ctx.beginPath();
        ctx.arc(n.x, n.y, n.r, 0, Math.PI * 2);
        if (n.leader) {
          ctx.shadowColor = "rgba(233, 185, 104, .9)";
          ctx.shadowBlur = 16;
          ctx.fillStyle = "#E9B968";
        } else {
          ctx.shadowBlur = 0;
          ctx.fillStyle = "rgba(233, 230, 223, .38)";
        }
        ctx.fill();
        ctx.shadowBlur = 0;
      }
    }

    function step() {
      for (var i = 0; i < nodes.length; i++) {
        var n = nodes[i];
        n.x += n.vx;
        n.y += n.vy;
        if (n.x < -20) n.x = W + 20;
        if (n.x > W + 20) n.x = -20;
        if (n.y < -20) n.y = H + 20;
        if (n.y > H + 20) n.y = -20;
      }
      drawFrame();
      raf = requestAnimationFrame(step);
    }

    var resizeTimer = null;
    window.addEventListener("resize", function () {
      clearTimeout(resizeTimer);
      resizeTimer = setTimeout(resize, 200);
    });

    resize();
    if (!reduceMotion) {
      raf = requestAnimationFrame(step);
      document.addEventListener("visibilitychange", function () {
        if (document.hidden) {
          cancelAnimationFrame(raf);
          raf = null;
        } else if (!raf) {
          raf = requestAnimationFrame(step);
        }
      });
    }
  })();

  /* ---------- 01 信息流实验 ---------- */
  (function labExperiment() {
    var svg = $("#labSvg");
    if (!svg) return;
    var dotsLayer = $("#labDots");
    var buttons = $$(".segmented button");
    var roPath = $("#roPath");
    var roAssume = $("#roAssume");
    var roResult = $("#roResult");
    var dots = [];
    var raf = null;

    var copy = {
      bullet: {
        path: "媒介 → 每一个人",
        assume: "直接、等量、即时",
        result: "未观察到整体态度转变"
      },
      two: {
        path: "媒介 → 意见领袖 → 其他人",
        assume: "信息经人际转述与过滤",
        result: "交谈之后改变主意的人更多"
      }
    };

    function buildDots() {
      dotsLayer.innerHTML = "";
      dots = [];
      var mode = svg.dataset.mode;
      var layer = mode === "bullet" ? $(".layer-bullet", svg) : $(".layer-two", svg);
      if (!layer) return;
      var paths = $$("path", layer);

      paths.forEach(function (path, pi) {
        var len = path.getTotalLength();
        for (var k = 0; k < 2; k++) {
          var dot = document.createElementNS("http://www.w3.org/2000/svg", "circle");
          dot.setAttribute("r", "3.4");
          dot.setAttribute("fill", mode === "bullet" ? "rgba(233,230,223,.6)" : "#E9B968");
          dotsLayer.appendChild(dot);
          dots.push({
            el: dot,
            path: path,
            len: len,
            offset: k / 2 + pi * 0.11,
            speed: mode === "bullet" ? 0.17 : 0.21
          });
        }
      });

      if (reduceMotion) {
        dots.forEach(function (d) {
          var pt = d.path.getPointAtLength(d.len * 0.5);
          d.el.setAttribute("cx", pt.x);
          d.el.setAttribute("cy", pt.y);
          d.el.setAttribute("opacity", "1");
        });
      }
    }

    function tick(now) {
      var t = now / 1000;
      dots.forEach(function (d) {
        var u = (t * d.speed + d.offset) % 1;
        var pt = d.path.getPointAtLength(u * d.len);
        d.el.setAttribute("cx", pt.x.toFixed(2));
        d.el.setAttribute("cy", pt.y.toFixed(2));
        d.el.setAttribute("opacity", Math.min(1, Math.sin(u * Math.PI) * 1.8).toFixed(2));
      });
      raf = requestAnimationFrame(tick);
    }

    function setMode(mode) {
      svg.dataset.mode = mode;
      buttons.forEach(function (btn) {
        var active = btn.dataset.mode === mode;
        btn.classList.toggle("is-active", active);
        btn.setAttribute("aria-pressed", String(active));
      });
      roPath.textContent = copy[mode].path;
      roAssume.textContent = copy[mode].assume;
      roResult.textContent = copy[mode].result;
      buildDots();
    }

    buttons.forEach(function (btn) {
      btn.addEventListener("click", function () { setMode(btn.dataset.mode); });
    });

    buildDots();
    if (!reduceMotion) raf = requestAnimationFrame(tick);
  })();

  /* ---------- 02 人物样本 ---------- */
  (function personas() {
    var grid = $("#personaGrid");
    var detail = $("#personaDetail");
    if (!grid || !detail) return;

    var data = [
      {
        name: "社区医生",
        tag: "健康议题",
        field: "疫苗接种、用药与就医选择",
        source: "专业判断，加上随时可以请教",
        relation: "邻居与熟人，平等往来",
        verdict: "典型意见领袖：影响发生在面对面的人际网络里。"
      },
      {
        name: "时尚买手",
        tag: "消费品味",
        field: "穿搭、品牌与折扣信息",
        source: "品味、信息差与圈内信誉",
        relation: "同好社群中的“先知道的人”",
        verdict: "单型意见领袖：只在自己熟悉的领域有效。"
      },
      {
        name: "群里的“懂王”",
        tag: "多领域",
        field: "数码、政策、育儿、装修……",
        source: "长期活跃、愿意解释、爱做功课",
        relation: "群友，身份完全平等",
        verdict: "多型意见领袖：跨议题活跃，但每个议题的权威程度不同。"
      },
      {
        name: "千万粉博主",
        tag: "泛娱乐",
        field: "生活方式与娱乐内容",
        source: "可见性、人格魅力、平台推荐",
        relation: "准社会关系，单向亲密",
        verdict: "更接近 influencer：有注意力，不一定有说服力。"
      }
    ];

    grid.innerHTML = data.map(function (item, i) {
      return '<button class="persona' + (i === 0 ? " is-active" : "") + '" type="button" data-i="' + i + '" aria-pressed="' + (i === 0) + '">' +
        '<span class="persona-name">' + item.name + '</span>' +
        '<span class="persona-tag">' + item.tag + '</span>' +
        '</button>';
    }).join("");

    function render(i) {
      var item = data[i];
      detail.innerHTML =
        '<div class="pd-row"><span>影响领域</span><p>' + item.field + '</p></div>' +
        '<div class="pd-row"><span>影响力来源</span><p>' + item.source + '</p></div>' +
        '<div class="pd-row"><span>与追随者</span><p>' + item.relation + '</p></div>' +
        '<div class="pd-row pd-row--verdict"><span>判断</span><p>' + item.verdict + '</p></div>';

      $$(".persona", grid).forEach(function (btn) {
        var active = Number(btn.dataset.i) === i;
        btn.classList.toggle("is-active", active);
        btn.setAttribute("aria-pressed", String(active));
      });
    }

    grid.addEventListener("click", function (e) {
      var btn = e.target.closest(".persona");
      if (!btn) return;
      render(Number(btn.dataset.i));
    });

    render(0);
  })();

  /* ---------- 03 结构演变 ---------- */
  (function evolution() {
    var svg = $("#stageSvg");
    if (!svg) return;
    var groups = $$(".stage", svg);
    var range = $("#stageRange");
    var labelButtons = $$(".slider-labels button");
    var els = {
      year: $("#stageYear"),
      name: $("#stageName"),
      structure: $("#stageStructure"),
      actor: $("#stageActor"),
      keywords: $("#stageKeywords"),
      quote: $("#stageQuote")
    };

    var stages = [
      {
        year: "1944—1955",
        name: "两级传播",
        structure: "媒介 → 意见领袖 → 追随者",
        actor: "社区里的活跃者、懂行的人",
        keywords: "人际影响 · 同质 · 信任",
        quote: "影响力来自“我认识他，而且他懂”。"
      },
      {
        year: "1950s—2000s",
        name: "多级传播",
        structure: "媒介 → 多级转发者 → 受众网络",
        actor: "版主、博主、早期大V",
        keywords: "多级扩散 · 网络中心度 · 反馈",
        quote: "信息可以跳很多次，每一跳都会变形。"
      },
      {
        year: "2010s—今",
        name: "平台化传播",
        structure: "内容 → 平台算法与创作者 → 粉丝社群",
        actor: "推荐系统、职业创作者、MCN",
        keywords: "可见性 · 准社会关系 · 可计量",
        quote: "先被算法看见，才可能被人相信。"
      }
    ];

    function setStage(i) {
      groups.forEach(function (g) {
        g.classList.toggle("is-on", Number(g.dataset.stage) === i);
      });
      labelButtons.forEach(function (btn) {
        btn.classList.toggle("is-active", Number(btn.dataset.stage) === i);
      });
      range.value = String(i);

      var s = stages[i];
      els.year.textContent = s.year;
      els.name.textContent = s.name;
      els.structure.textContent = s.structure;
      els.actor.textContent = s.actor;
      els.keywords.textContent = s.keywords;
      els.quote.textContent = s.quote;
    }

    range.addEventListener("input", function () { setStage(Number(range.value)); });
    labelButtons.forEach(function (btn) {
      btn.addEventListener("click", function () { setStage(Number(btn.dataset.stage)); });
    });

    setStage(0);
  })();

  /* ---------- 04 四种现场 ---------- */
  (function fieldScenarios() {
    var tabs = $("#scenarioTabs");
    var panel = $("#scenarioPanel");
    if (!tabs || !panel) return;

    var data = [
      {
        name: "微博大V",
        kicker: "PUBLIC OPINION",
        desc: "公共议题中最接近古典意见领袖的角色：以表达力和声量，把一件被忽略的事推上桌面。",
        path: ["公共议题", "大V 转发", "热搜与媒体跟进"],
        source: "表达力、议题设置能力、粉丝规模",
        money: "广告、代言、付费内容、账号矩阵",
        risk: "情绪极化、人设翻车、影响力注水"
      },
      {
        name: "小红书 KOC",
        kicker: "WORD OF MOUTH",
        desc: "更像卡茨笔下“和你一样的普通人”：垂直、具体、可复制，影响发生在搜索框与比价的那一瞬。",
        path: ["真实体验笔记", "搜索与推荐", "种草与比价"],
        source: "真实感、垂直经验、生活方案的可复制性",
        money: "合作笔记、带货佣金、私域转化",
        risk: "虚假种草、滤镜失真、软广不标注"
      },
      {
        name: "直播主播",
        kicker: "LIVE COMMERCE",
        desc: "讲解、演示、报价与下单挤进同一块屏幕，意见领袖第一次与销售渠道完全重合。",
        path: ["直播间讲解", "限时价格", "即时下单"],
        source: "选品能力、现场说服、陪伴感",
        money: "坑位费、佣金、自营品牌",
        risk: "虚假宣传、售后纠纷、个人与品牌强绑定"
      },
      {
        name: "饭圈“粉头”",
        kicker: "FANDOM",
        desc: "不依赖大众知名度，而依赖组织力与情感动员。她们是社群内部的意见领袖，也是行动的协调者。",
        path: ["站姐 / 大粉组织", "打投与控评", "群体行动"],
        source: "组织能力、情感动员、内部信息优势",
        money: "应援集资、周边、流量生意",
        risk: "集资不透明、群体极化、网络暴力"
      }
    ];

    tabs.innerHTML = data.map(function (item, i) {
      return '<button type="button" role="tab" data-i="' + i + '" aria-selected="' + (i === 0) + '" class="' + (i === 0 ? "is-active" : "") + '">' + item.name + "</button>";
    }).join("");

    function render(i) {
      var item = data[i];
      var flow = item.path.map(function (step) {
        return '<span class="pill">' + step + "</span>";
      }).join('<span class="flow-arrow">→</span>');

      panel.innerHTML =
        '<p class="scenario-kicker">' + item.kicker + "</p>" +
        "<h3>" + item.name + "</h3>" +
        '<p class="scenario-desc">' + item.desc + "</p>" +
        '<div class="path-flow">' + flow + "</div>" +
        '<dl class="scenario-rows">' +
          "<div><dt>影响力来源</dt><dd>" + item.source + "</dd></div>" +
          "<div><dt>变现方式</dt><dd>" + item.money + "</dd></div>" +
          "<div><dt>风险</dt><dd>" + item.risk + "</dd></div>" +
        "</dl>";

      $$("button", tabs).forEach(function (btn) {
        var active = Number(btn.dataset.i) === i;
        btn.classList.toggle("is-active", active);
        btn.setAttribute("aria-selected", String(active));
      });
    }

    tabs.addEventListener("click", function (e) {
      var btn = e.target.closest("button");
      if (!btn) return;
      var i = Number(btn.dataset.i);
      panel.classList.add("is-switching");
      window.setTimeout(function () {
        render(i);
        panel.classList.remove("is-switching");
      }, 160);
    });

    render(0);
  })();

  /* ---------- 05 自测 ---------- */
  (function quiz() {
    var list = $("#quizList");
    var scoreEl = $("#quizScore");
    if (!list) return;

    var questions = [
      {
        q: "一位粉丝两千万的娱乐博主推荐了一款面膜，销量随即暴涨。他最可能是：",
        options: ["意见领袖", "影响者（influencer）", "把关人"],
        answer: 1,
        explain: "规模带来的是可见性，不是信任。影响者能否说服，取决于他与粉丝的关系质量，而不只是粉丝数量。"
      },
      {
        q: "“两级传播”假说最初来自哪项研究？",
        options: ["伊里县选民研究", "佩恩基金研究", "沉默的螺旋"],
        answer: 0,
        explain: "1940 年伊里县研究，成果写成《人民的选择》（1944），第一次系统提出媒介—意见领袖—受众的流向。"
      },
      {
        q: "下列哪一项最符合“意见领袖是角色，而不是身份”？",
        options: ["意见领袖天生具有领袖气质", "同一个人在不同议题上可能既是领袖也是追随者", "意见领袖必须是某个领域的专业人士"],
        answer: 1,
        explain: "角色随议题和情境变化。专业性是加分项，但不是定义的必要条件。"
      }
    ];

    var answered = 0;
    var correct = 0;

    list.innerHTML = questions.map(function (item, qi) {
      var options = item.options.map(function (opt, oi) {
        return '<button class="option" type="button" data-q="' + qi + '" data-o="' + oi + '">' + opt + "</button>";
      }).join("");
      return '<div class="q" data-q="' + qi + '">' +
        '<p class="q-title"><span class="q-index">Q' + (qi + 1) + "</span><span>" + item.q + "</span></p>" +
        '<div class="options">' + options + "</div>" +
        '<p class="explain" data-explain="' + qi + '"></p>' +
        "</div>";
    }).join("");

    list.addEventListener("click", function (e) {
      var btn = e.target.closest(".option");
      if (!btn || btn.disabled) return;

      var qi = Number(btn.dataset.q);
      var oi = Number(btn.dataset.o);
      var item = questions[qi];
      var box = list.querySelector('.q[data-q="' + qi + '"]');
      if (box.dataset.done === "1") return;

      box.dataset.done = "1";
      $$(".option", box).forEach(function (opt, idx) {
        opt.disabled = true;
        if (idx === item.answer) opt.classList.add("is-correct");
      });
      if (oi !== item.answer) btn.classList.add("is-wrong");

      var explain = list.querySelector('[data-explain="' + qi + '"]');
      explain.textContent = item.explain;
      explain.classList.add("is-on");

      answered += 1;
      if (oi === item.answer) correct += 1;
      scoreEl.textContent = correct + " / " + questions.length;
      if (answered === questions.length) {
        scoreEl.textContent = correct + " / " + questions.length + (correct === 3 ? "  全对" : "");
      }
    });
  })();

  /* ---------- 06 视频占位 ---------- */
  (function videoSlot() {
    var video = $("#lectureVideo");
    var fallback = $("#videoFallback");
    if (!video || !fallback) return;

    function showFallback() { fallback.classList.add("is-on"); }
    function hideFallback() { fallback.classList.remove("is-on"); }

    var source = video.querySelector("source");
    if (source) source.addEventListener("error", showFallback);
    video.addEventListener("error", showFallback);
    video.addEventListener("loadeddata", hideFallback);
    video.addEventListener("play", hideFallback);

    /* 视频文件缺失时，error 可能早于脚本加载，这里补一次状态检查 */
    window.setTimeout(function () {
      if (video.networkState === 3 || video.error) showFallback();
    }, 700);
  })();
})();
