import Image from "next/image";
import { worldModelProviders, type WorldModelProviderId } from "./worldModels";

/**
 * Which world model rendered the background: one quiet line, placed by the world's footer. Sentence case at 12px sits
 * level with the 11px uppercase place label beside it (their capitals match), and never drops below 11px.
 */
export function WorldCredit({ provider: id }: { provider: WorldModelProviderId }) {
  const provider = worldModelProviders[id];
  const logo = provider.logo;
  return (
    // Baseline alignment: a logo's wordmark sits on the bottom of its file, so it lands on the text's baseline.
    <p className="flex items-baseline gap-1.5 text-[12px] leading-none text-paper/90">
      <span>World model rendered with</span>
      {logo ? (
        <Image
          src={logo.src}
          alt={provider.name}
          width={logo.width}
          height={logo.height}
          unoptimized
          // The wordmark's capitals are about half the logo's height; at 15px its bolder letters balance the 12px text.
          className="h-[15px] w-auto drop-shadow-sm"
        />
      ) : (
        <span className="font-medium">{provider.name}</span>
      )}
    </p>
  );
}
