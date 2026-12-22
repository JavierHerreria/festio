import { createTheme } from '@mui/material/styles';

const FONT_FAMILY =
  "'DM Sans', system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif";

const PRIMARY = '#2E4FE0';
const SECONDARY = '#B7C9A8';
const ACCENT = '#6A7180';
const NEUTRAL = '#F4F4F0';

const theme = createTheme({
  palette: {
    primary: {
      main: PRIMARY,
      contrastText: '#FFFFFF',
    },
    secondary: {
      main: SECONDARY,
      contrastText: '#0B0B0B',
    },
    error: {
      main: '#E57373',
      light: '#FAD4D4',
      dark: '#C76060',
      contrastText: '#FFFFFF',
    },
    text: {
      primary: '#0B0B0B',
      secondary: ACCENT,
    },
    background: {
      default: NEUTRAL,
      paper: '#FFFFFF',
    },
    divider: 'rgba(11, 11, 11, 0.08)',
  },
  shape: {
    borderRadius: 12,
  },
  typography: {
    fontFamily: FONT_FAMILY,
    h1: { fontWeight: 800, letterSpacing: '-0.02em' },
    h2: { fontWeight: 800, letterSpacing: '-0.02em' },
    h3: { fontWeight: 700, letterSpacing: '-0.01em' },
    h4: { fontWeight: 700, letterSpacing: '-0.01em' },
    h5: { fontWeight: 600 },
    h6: { fontWeight: 600 },
    button: {
      fontWeight: 600,
      textTransform: 'none',
      letterSpacing: 0,
    },
    overline: {
      fontWeight: 500,
      letterSpacing: '0.18em',
    },
  },
  components: {
    MuiButton: {
      defaultProps: { disableElevation: true },
      styleOverrides: {
        root: {
          borderRadius: 10,
          paddingTop: 12,
          paddingBottom: 12,
        },
        sizeLarge: {
          paddingTop: 14,
          paddingBottom: 14,
        },
      },
    },
    MuiTextField: {
      defaultProps: {
        variant: 'outlined',
        size: 'medium',
        fullWidth: true,
      },
    },
    MuiOutlinedInput: {
      styleOverrides: {
        root: {
          borderRadius: 10,
          backgroundColor: '#FFFFFF',
        },
      },
    },
    MuiPaper: {
      styleOverrides: {
        rounded: {
          borderRadius: 20,
        },
      },
    },
  },
});

export default theme;
