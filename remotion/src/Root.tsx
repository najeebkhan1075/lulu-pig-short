import React from "react";
import { Composition } from "remotion";
import { LuluShort, LULU_FRAMES } from "./videos/lulu/Bridge";

export const RemotionRoot: React.FC = () => (
  <>
    <Composition id="LuluShort" component={LuluShort} durationInFrames={LULU_FRAMES} fps={30} width={1080} height={1920} />
  </>
);
