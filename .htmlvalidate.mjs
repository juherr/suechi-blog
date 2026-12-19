// Validates the built HTML (dist/) with html-validate, run by
// scripts/validate-html.mjs. Each rule turned off is explained here.
export default {
  extends: ['html-validate:recommended'],
  rules: {
    // The WordPress posts align and size text and images with inline styles
    // (text-align, float, width...), and so does the tag cloud of the theme.
    // They are part of the historical rendering and are kept.
    'no-inline-style': 'off',
    // The WordPress HTML writes void elements as <br /> and <img ... />, both
    // valid HTML; mixing both styles is not an error.
    'void-style': 'off',
    // Post titles come from the old blog and stay as they are (permalinks, SEO).
    'long-title': 'off',
  },
};
