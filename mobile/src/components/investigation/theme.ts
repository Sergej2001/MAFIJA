export const investigation = {
  color: {
    board: '#292724', paper: '#DFD8C8', paperLight: '#EAE2D2', ink: '#292C28', red: '#A23E33',
    active: '#4A6446', muted: '#ADA294', secondary: '#625C52',
    light: '#F2E8D5', edge: '#867965', folder: '#C7B89D',
    accent: '#892F28', destructive: '#722622', warning: '#765309',
    selected: '#EAD3C2', pressed: '#CDC0AA', focus: '#A23E33', focusOnDark: '#FFC982',
    disabledPaper: '#C9C0B0', disabledInk: '#504A41', grain: '#FFFFFF0B', paperGrain: '#574B3515',
    portrait: '#9A9689', silhouette: '#494744',
  },
  phase: {
    waiting: '#39332E', reveal: '#625541', night: '#343E50', morning: '#634B38',
    discussion: '#39332E', voting: '#403631', results: '#543A32', end: '#292724',
  },
  team: { town: '#365A37', mafia: '#7C251F', neutral: '#663F78' },
  text: { status: 12, small: 14, body: 16, subtitle: 18, title: 26, timer: 52 },
  space: { xxs: 2, xs: 4, sm: 8, md: 12, lg: 16, xl: 24 },
  size: { touch: 48, gameHeader: 72, content: 760, portrait: 68, portraitSmall: 44 },
  border: { line: 1, strong: 2, corner: 2 },
  shadow: { shadowColor: '#161410', shadowOpacity: 0.3, shadowRadius: 4, shadowOffset: { width: 1, height: 3 }, elevation: 3 },
} as const;
