// The video page: slides that change in step with the narration. Each slide
// carries the time it comes up (data-start) and each item that appears later
// carries its own (data-at); the recording's position decides what is shown,
// so pausing, seeking and replaying always stay in step.
(function () {
  var root = document.getElementById("video");
  if (!root) return;
  root.classList.add("ready");

  var audio = root.querySelector("audio");
  var stage = root.querySelector(".stage");
  var playButtons = Array.prototype.slice.call(root.querySelectorAll(".play, .big-play"));
  var bar = root.querySelector("input[type=range]");
  var time = root.querySelector(".time");
  var captionBox = root.querySelector(".caption");
  var captionButton = root.querySelector(".captions");
  var fullscreenButton = root.querySelector(".fullscreen");

  var slides = Array.prototype.slice.call(root.querySelectorAll(".slide"));
  var starts = slides.map(function (slide) {
    return Number(slide.getAttribute("data-start"));
  });
  var steps = slides.map(function (slide) {
    return Array.prototype.map.call(slide.querySelectorAll("[data-at]"), function (element) {
      return { element: element, at: Number(element.getAttribute("data-at")) };
    });
  });
  var captionData = document.getElementById("video-captions");
  var captions = captionData ? JSON.parse(captionData.textContent) : [];
  var captionStarts = captions.map(function (caption) { return caption[0]; });

  var current = -1;
  var currentCaption = -2;

  function clock(seconds) {
    if (!isFinite(seconds)) return "";
    seconds = Math.floor(seconds);
    var rest = seconds % 60;
    return Math.floor(seconds / 60) + ":" + (rest < 10 ? "0" : "") + rest;
  }

  // Index of the last entry of an ascending list that is not after `value`.
  function lastStarted(list, value) {
    var found = -1;
    var low = 0;
    var high = list.length - 1;
    while (low <= high) {
      var middle = (low + high) >> 1;
      if (list[middle] <= value) {
        found = middle;
        low = middle + 1;
      } else {
        high = middle - 1;
      }
    }
    return found;
  }

  function draw() {
    var now = audio.currentTime;
    var index = Math.max(0, lastStarted(starts, now));
    if (index !== current) {
      if (current >= 0) slides[current].classList.remove("current");
      slides[index].classList.add("current");
      current = index;
    }
    steps[index].forEach(function (step) {
      step.element.classList.toggle("shown", now >= step.at);
    });

    var caption = root.classList.contains("started") && !audio.ended
      ? lastStarted(captionStarts, now)
      : -1;
    if (caption !== currentCaption) {
      currentCaption = caption;
      captionBox.textContent = caption >= 0 ? captions[caption][1] : "";
    }
  }

  function loop() {
    draw();
    if (!audio.paused) window.requestAnimationFrame(loop);
  }

  function show() {
    if (isFinite(audio.duration)) {
      bar.max = Math.floor(audio.duration);
      bar.value = Math.floor(audio.currentTime);
    }
    time.textContent = clock(audio.currentTime) + " / " + clock(audio.duration);
    draw();
  }

  function toggle() {
    if (audio.paused) {
      if (audio.ended) audio.currentTime = 0;
      audio.play();
    } else {
      audio.pause();
    }
  }

  function seek(seconds) {
    var end = isFinite(audio.duration) ? audio.duration : seconds;
    audio.currentTime = Math.max(0, Math.min(seconds, end));
    show();
  }

  // To the start of the next slide, or back to the start of this one (and
  // to the one before when this one has only just begun).
  function jump(direction) {
    var index = Math.max(0, lastStarted(starts, audio.currentTime));
    if (direction > 0) {
      if (index + 1 < starts.length) seek(starts[index + 1]);
    } else if (audio.currentTime - starts[index] > 1.5 || index === 0) {
      seek(starts[index]);
    } else {
      seek(starts[index - 1]);
    }
  }

  playButtons.forEach(function (button) {
    button.addEventListener("click", toggle);
  });
  stage.addEventListener("click", function (event) {
    if (!event.target.closest("button")) toggle();
  });
  root.querySelector(".previous").addEventListener("click", function () { jump(-1); });
  root.querySelector(".next").addEventListener("click", function () { jump(1); });

  audio.addEventListener("play", function () {
    root.classList.add("playing", "started");
    playButtons.forEach(function (button) { button.setAttribute("aria-pressed", "true"); });
    loop();
  });
  audio.addEventListener("pause", function () {
    root.classList.remove("playing");
    playButtons.forEach(function (button) { button.setAttribute("aria-pressed", "false"); });
  });
  ["timeupdate", "loadedmetadata", "durationchange", "seeked", "ended"].forEach(function (name) {
    audio.addEventListener(name, show);
  });
  bar.addEventListener("input", function () {
    root.classList.add("started");
    seek(Number(bar.value));
  });

  // The video is what this page is for, so its keys work wherever the
  // focus is, except where a key already means something.
  document.addEventListener("keydown", function (event) {
    if (event.target === bar || event.altKey || event.ctrlKey || event.metaKey) return;
    var tag = event.target.tagName;
    var activates = tag === "BUTTON" || tag === "A";
    if ((event.key === " " && !activates) || event.key === "k") {
      toggle();
    } else if (event.key === "ArrowRight") {
      seek(audio.currentTime + 5);
    } else if (event.key === "ArrowLeft") {
      seek(audio.currentTime - 5);
    } else {
      return;
    }
    event.preventDefault();
  });

  // Captions: on unless the viewer switched them off before.
  function setCaptions(on) {
    root.classList.toggle("captions-off", !on);
    captionButton.setAttribute("aria-pressed", on ? "true" : "false");
  }
  var stored = null;
  try {
    stored = window.localStorage.getItem("video-captions");
  } catch (error) {}
  setCaptions(stored !== "off");
  captionButton.addEventListener("click", function () {
    var on = root.classList.contains("captions-off");
    setCaptions(on);
    try {
      window.localStorage.setItem("video-captions", on ? "on" : "off");
    } catch (error) {}
  });

  var enter = root.requestFullscreen || root.webkitRequestFullscreen;
  var leave = document.exitFullscreen || document.webkitExitFullscreen;
  if (enter && leave) {
    fullscreenButton.addEventListener("click", function () {
      if (document.fullscreenElement || document.webkitFullscreenElement) {
        leave.call(document);
      } else {
        enter.call(root);
      }
    });
  } else {
    fullscreenButton.hidden = true;
  }

  show();
})();
