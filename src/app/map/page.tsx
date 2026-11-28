"use client";

/**
 * Outbreak map: official Punjab Pest Warning scouting (hot-spot % per tehsil)
 * plus counts of farmer checks made in the app.
 */
import "leaflet/dist/leaflet.css";
import type { LayerGroup, Map as LeafletMap } from "leaflet";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import {
  MAP_PESTS,
  MAP_PEST_LABELS,
  OFFICIAL_SCOUTING,
  SCOUTING_SOURCE,
  SCOUTING_WEEK,
  hotspots,
  type MapPest,
} from "@/lib/scouting";

interface ReportSummary {
  configured: boolean;
  total: number;
  byProblem: Record<string, number>;
}

function colour(pct: number): string {
  if (pct <= 0) return "#9aa5ab";
  if (pct < 2) return "#f5b301";
  if (pct < 5) return "#f57c00";
  return "#d32f2f";
}

function radius(pct: number): number {
  return pct <= 0 ? 4 : Math.min(26, 7 + pct * 1.3);
}

export default function OutbreakMap() {
  const [pest, setPest] = useState<MapPest>("mealybug");
  const [reports, setReports] = useState<ReportSummary | null>(null);
  const mapEl = useRef<HTMLDivElement>(null);
  const map = useRef<LeafletMap | null>(null);
  const layer = useRef<LayerGroup | null>(null);
  const L = useRef<typeof import("leaflet") | null>(null);

  // Create the map once.
  useEffect(() => {
    let cancelled = false;
    (async () => {
      const leaflet = await import("leaflet");
      if (cancelled || !mapEl.current || map.current) return;
      L.current = leaflet;
      map.current = leaflet.map(mapEl.current, { zoomControl: true }).setView([30.3, 71.7], 7);
      leaflet
        .tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
          maxZoom: 12,
          attribution: "&copy; OpenStreetMap contributors",
        })
        .addTo(map.current);
      layer.current = leaflet.layerGroup().addTo(map.current);
      setPest((p) => p); // trigger the draw effect
      drawLayer("mealybug");
    })();
    fetch("/api/reports")
      .then((r) => r.json())
      .then((j: ReportSummary) => !cancelled && setReports(j))
      .catch(() => undefined);
    return () => {
      cancelled = true;
      map.current?.remove();
      map.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function drawLayer(p: MapPest) {
    const leaflet = L.current;
    if (!leaflet || !layer.current) return;
    layer.current.clearLayers();
    // Draw zeros first so hot spots sit on top.
    const sorted = [...OFFICIAL_SCOUTING].sort((a, b) => a[p] - b[p]);
    for (const t of sorted) {
      const pct = t[p];
      leaflet
        .circleMarker([t.lat, t.lon], {
          radius: radius(pct),
          color: "#ffffff",
          weight: 1,
          fillColor: colour(pct),
          fillOpacity: pct > 0 ? 0.8 : 0.45,
        })
        .bindPopup(
          `<b>${t.tehsil}</b><br/>${MAP_PEST_LABELS[p].en}: <b>${pct}%</b> of scouted spots ${
            p === "clcv" ? "infected" : "above threshold"
          }<br/><small>${t.spotsVisited} spots visited · ${SCOUTING_WEEK}</small>`,
        )
        .addTo(layer.current);
    }
  }

  useEffect(() => {
    drawLayer(pest);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pest]);

  const top = hotspots(pest, 5);

  return (
    <div className="map-app">
      <header className="header">
        <Link href="/" className="back" aria-label="Back to chat">
          ←
        </Link>
        <div className="title">
          <div className="ur">کیڑوں کا نقشہ</div>
          <div className="sub">Pest outbreak map · Punjab cotton · {SCOUTING_WEEK}</div>
        </div>
      </header>

      <nav className="pest-chips" aria-label="Choose pest">
        {MAP_PESTS.map((p) => (
          <button key={p} aria-pressed={p === pest} onClick={() => setPest(p)}>
            <span className="ur">{MAP_PEST_LABELS[p].ur}</span>
            <small>{MAP_PEST_LABELS[p].en}</small>
          </button>
        ))}
      </nav>

      <div ref={mapEl} className="map" role="img" aria-label={`Map of ${MAP_PEST_LABELS[pest].en} hot spots by tehsil`} />

      <section className="map-panel">
        <div className="legend">
          <span><i style={{ background: "#9aa5ab" }} /> 0%</span>
          <span><i style={{ background: "#f5b301" }} /> &lt;2%</span>
          <span><i style={{ background: "#f57c00" }} /> 2–5%</span>
          <span><i style={{ background: "#d32f2f" }} /> ≥5%</span>
          <span className="muted">of scouted spots {pest === "clcv" ? "infected" : "above the official threshold"}</span>
        </div>

        <h3>
          Top hot spots: {MAP_PEST_LABELS[pest].en}
        </h3>
        {top.length ? (
          <ol>
            {top.map((t) => (
              <li key={t.tehsil}>
                {t.tehsil}: <b>{t[pest]}%</b>
              </li>
            ))}
          </ol>
        ) : (
          <p className="muted">No tehsil above threshold this week.</p>
        )}

        <h3>Farmer checks in this app</h3>
        {reports === null ? (
          <p className="muted">Loading…</p>
        ) : !reports.configured ? (
          <p className="muted">Live farmer reports appear here once the report store is connected.</p>
        ) : (
          <p>
            <b>{reports.total}</b> photo checks so far
            {Object.keys(reports.byProblem).length > 0 &&
              `: ${Object.entries(reports.byProblem)
                .sort((a, b) => b[1] - a[1])
                .slice(0, 5)
                .map(([k, v]) => `${k.replace(/^(cotton|wheat)_/, "").replace(/_/g, " ")} ${v}`)
                .join(", ")}`}
          </p>
        )}

        <p className="source">
          Official data: {SCOUTING_SOURCE}. Dots are approximate tehsil centres. Today this report is published weekly as a
          PDF; the map makes it readable at a glance and adds what farmers report through the app.
        </p>
      </section>
    </div>
  );
}
