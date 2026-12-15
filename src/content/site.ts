/**
 * Site-wide copy shared by the 2D gallery and the 3D world. The headline is set in sentence case here and shown in
 * capitals by CSS, so screen readers read it as words. Lines break where a wide screen breaks them.
 */
export const HEADLINE_LINES = ["Enable access to", "understanding & action", "through spatial AI"] as const;

export const HEADLINE = HEADLINE_LINES.join(" ");

/** The intro under the 2D hero, also the 3D home's opening while the world loads (Eric, Dec 15). */
export const BIO_LINES = [
  "Eric creates 3D & AI software products that enable access to understanding & action.",
  "He’s worked with startups backed by Sequoia to enterprises such as Nvidia.",
  "His products have been presented at an Autodesk Keynote and Stanford University.",
] as const;
