export const ROUTE_OVERLAY_SCRIPT = `
(function () {
  var attachedMap = null;
  var latestPayload = null;
  var lastFitKey = null;
  var retryTimer = null;
  var retryCount = 0;
  var isApplying = false;

  var SRC_OSRM = "atlasys-ov-osrm-src";
  var LYR_OSRM = "atlasys-ov-osrm-line";
  var SRC_TRANSIT = "atlasys-ov-transit-src";
  var LYR_TRANSIT_CASING = "atlasys-ov-transit-casing";
  var LYR_TRANSIT_LINE = "atlasys-ov-transit-line";
  var LYR_TRANSIT_WALK = "atlasys-ov-transit-walk";

  function clearRetry() {
    if (retryTimer !== null) {
      clearTimeout(retryTimer);
      retryTimer = null;
    }
  }

  function scheduleRetry() {
    clearRetry();
    if (retryCount >= 30) return;
    retryCount += 1;
    retryTimer = setTimeout(function () {
      retryTimer = null;
      applyNow();
    }, 200);
  }

  function ensureSource(map, id, data) {
    var existing = null;
    try {
      existing = map.getSource(id);
    } catch (_) {}
    if (existing && typeof existing.setData === "function") {
      existing.setData(data);
    } else {
      map.addSource(id, { type: "geojson", data: data });
    }
  }

  function ensureLayer(map, spec) {
    if (!map.getLayer(spec.id)) {
      map.addLayer(spec);
    }
  }

  function applyNow() {
    var map = attachedMap;
    if (!map || !latestPayload || isApplying) return false;
    isApplying = true;
    try {
      ensureSource(map, SRC_OSRM, latestPayload.osrm);
      ensureLayer(map, {
        id: LYR_OSRM,
        type: "line",
        source: SRC_OSRM,
        layout: { "line-join": "round", "line-cap": "round" },
        paint: {
          "line-color": ["get", "color"],
          "line-width": ["get", "width"]
        }
      });

      ensureSource(map, SRC_TRANSIT, latestPayload.transit);
      ensureLayer(map, {
        id: LYR_TRANSIT_CASING,
        type: "line",
        source: SRC_TRANSIT,
        filter: ["!=", ["get", "walking"], 1],
        layout: { "line-join": "round", "line-cap": "round" },
        paint: {
          "line-color": "#000000",
          "line-width": ["get", "casingWidth"],
          "line-opacity": 0.15
        }
      });
      ensureLayer(map, {
        id: LYR_TRANSIT_LINE,
        type: "line",
        source: SRC_TRANSIT,
        filter: ["==", ["get", "walking"], 0],
        layout: { "line-join": "round", "line-cap": "round" },
        paint: {
          "line-color": ["get", "color"],
          "line-width": ["get", "width"]
        }
      });
      ensureLayer(map, {
        id: LYR_TRANSIT_WALK,
        type: "line",
        source: SRC_TRANSIT,
        filter: ["==", ["get", "walking"], 1],
        layout: { "line-join": "round", "line-cap": "butt" },
        paint: {
          "line-color": ["get", "color"],
          "line-width": ["get", "width"],
          "line-dasharray": [1.5, 1.5]
        }
      });

      if (
        !map.getLayer(LYR_OSRM) ||
        !map.getLayer(LYR_TRANSIT_LINE) ||
        !map.getLayer(LYR_TRANSIT_WALK)
      ) {
        scheduleRetry();
        return false;
      }

      if (
        latestPayload.fitKey !== null &&
        latestPayload.fitKey !== lastFitKey &&
        latestPayload.bounds
      ) {
        lastFitKey = latestPayload.fitKey;
        try {
          map.fitBounds(latestPayload.bounds, {
            padding: latestPayload.padding,
            duration: 800
          });
        } catch (_) {}
      }

      clearRetry();
      return true;
    } catch (_) {
      scheduleRetry();
      return false;
    } finally {
      isApplying = false;
    }
  }

  function installOnMap(map) {
    attachedMap = map;
    lastFitKey = null;
    map.__atlasysSyncRouteOverlay = function (payload) {
      latestPayload = payload;
      retryCount = 0;
      applyNow();
      return true;
    };

    map.on("style.load", function () {
      applyNow();
    });
    map.on("styledata", function () {
      try {
        if (
          latestPayload &&
          (!map.getLayer(LYR_OSRM) || !map.getLayer(LYR_TRANSIT_LINE))
        ) {
          applyNow();
        }
      } catch (_) {}
    });

    if (latestPayload) {
      retryCount = 0;
      applyNow();
    }
  }

  function tick() {
    try {
      var controller = window.__RNML_CONTROLLER;
      var map = controller ? controller.map : null;
      if (map && map !== attachedMap) installOnMap(map);
    } catch (_) {}
  }

  tick();
  setInterval(tick, 500);
  return true;
})();
`;
