"use client";

import { useCallback, useEffect, useState, type ReactNode } from "react";
import dynamic from "next/dynamic";
import { projectBySlug } from "@/content/projects";
import type { WorldProgress, WorldStatus } from "./SplatWorldScene";
import { markLoad } from "./loadMarks";
import { ProjectWindow } from "./ProjectWindow";
import { WorldPoster } from "./WorldPoster";
import { RESET_VIEW_EVENT } from "./ResetViewButton";
import { WorldCredit } from "./WorldCredit";
import { WorldLoadStatus } from "./WorldLoadStatus";
import type { SplatWorld } from "./worlds";

const SplatWorldScene = dynamic(() => import("./SplatWorldScene"), { ssr: false });

const STATUS_COPY: Record<WorldStatus, string | null> = {
  loading: "Loading world",
  ready: null,
  error: "This world isn't available here yet",
};

/**
 * Full-screen splat world with its project cards; the label stays in the gallery frame, outside the image. Picking a
 * card flies the camera up to it, then opens the project's window; closing it flies the camera back. Children overlay
 * the world.
 */
export function SplatWorldView({
  world,
  intro,
  children,
}: {
  world: SplatWorld;
  /** Shown over the world from the starting viewpoint once it loads; fades for good at the visitor's first move. */
  intro?: ReactNode;
  children?: ReactNode;
}) {
  const [status, setStatus] = useState<WorldStatus>("loading");
  const [progress, setProgress] = useState<WorldProgress>({ splats: 0, backdrop: 0 });
  const report = useCallback((p: Partial<WorldProgress>) => setProgress((prev) => ({ ...prev, ...p })), []);
  // The cards have painted their images: the poster (which shows them) can hand over without a dip.
  const [portalsReady, setPortalsReady] = useState(false);
  const portals = useCallback(() => setPortalsReady(true), []);
  const [moved, setMoved] = useState(false);
  const markMoved = useCallback(() => {
    setMoved(true);
    markLoad("moved");
  }, []);
  const [selected, setSelected] = useState<string | null>(null);
  const [open, setOpen] = useState<string | null>(null);
  // With a poster on screen, loading needs no words: the photo is the loading state.
  const message = status === "loading" && world.poster ? null : STATUS_COPY[status];
  // The headline shows from the first byte over a poster (Eric, Dec 13), otherwise once the world is drawn.
  const showIntro = !moved && (status === "ready" || !!world.poster);
  const project = open ? projectBySlug[open] : null;

  const select = useCallback((slug: string) => setSelected((s) => s ?? slug), []);
  const arrive = useCallback((slug: string) => setOpen(slug), []);
  const close = useCallback(() => {
    setOpen(null);
    setSelected(null);
  }, []);

  // The logo in the 3D top bar: close any open project and fly back to the starting viewpoint.
  const [resetSignal, setResetSignal] = useState(0);
  useEffect(() => {
    const reset = () => {
      setOpen(null);
      setSelected(null);
      setResetSignal((n) => n + 1);
    };
    window.addEventListener(RESET_VIEW_EVENT, reset);
    return () => window.removeEventListener(RESET_VIEW_EVENT, reset);
  }, []);

  return (
    // Dragging to look around must never highlight the headline or footer, so the world is unselectable; the opened
    // project window opts back in, so its text highlights like a project page.
    <main className="fixed inset-0 bg-gallery select-none">
      <SplatWorldScene
        world={world}
        onStatus={setStatus}
        onProgress={report}
        onPortalsReady={portals}
        selected={selected}
        onSelect={select}
        onArrive={arrive}
        resetSignal={resetSignal}
        onMoved={markMoved}
      />
      {world.poster && <WorldPoster poster={world.poster} hidden={status === "ready" && portalsReady} />}
      {intro && (
        <div
          aria-hidden={!showIntro}
          className={`pointer-events-none absolute inset-x-0 top-[16svh] flex flex-col items-center gap-7 tablet:top-[12svh] px-6 transition-[opacity,translate] duration-700 ease-out motion-reduce:transition-none ${
            showIntro ? "translate-y-0 opacity-100" : "-translate-y-2 opacity-0"
          }`}
        >
          {intro}
          {/* Under the headline so it's the first thing read (Eric, Dec 14); only over a poster, which shows from the
              first byte. Worlds without one keep the centred message below. */}
          {world.poster && <WorldLoadStatus status={status} progress={progress} portalsReady={portalsReady} />}
        </div>
      )}
      {message && (
        <div className="pointer-events-none absolute inset-0 grid place-items-center text-[11px] uppercase tracking-[0.16em] text-ink-3">
          {message}
        </div>
      )}
      {/* The footer: where you are, and which world model rendered it. Phones stack the two lines on one left edge;
          wider screens split them to the corners on a shared baseline. Both clear the iPhone home indicator. */}
      <footer className="pointer-events-none absolute inset-x-[max(16px,env(safe-area-inset-left))] bottom-[max(16px,env(safe-area-inset-bottom))] flex flex-col items-start gap-2 text-paper text-shadow-sm tablet:flex-row tablet:items-end tablet:justify-between">
        <p className="text-[11px] leading-none tracking-[0.14em] uppercase">{world.label}</p>
        {world.renderedBy && <WorldCredit provider={world.renderedBy} />}
      </footer>
      {/* The cards are drawn in WebGL; screen-reader and keyboard visitors open the same projects from this list. */}
      <nav aria-label="Projects" className="sr-only">
        <ul>
          {world.cards.map(({ slug }) => {
            const p = projectBySlug[slug];
            return p ? (
              <li key={slug}>
                <button type="button" onClick={() => select(slug)}>
                  {p.cardTitle ?? p.title}
                </button>
              </li>
            ) : null;
          })}
        </ul>
      </nav>
      {children}
      {project && <ProjectWindow key={project.slug} project={project} onClose={close} />}
    </main>
  );
}
