import { Box, Typography } from '@mui/material';

type Props = {
  size?: 'sm' | 'md' | 'lg';
  showSlogan?: boolean;
};

const SIZES: Record<NonNullable<Props['size']>, {
  fontSize: number;
  dot: number;
  gap: number;
  slogan: number;
  sloganGap: number;
  sloganSpacing: string;
}> = {
  sm: { fontSize: 40, dot: 9, gap: 4, slogan: 10, sloganGap: 4, sloganSpacing: '0.2em' },
  md: { fontSize: 60, dot: 13, gap: 6, slogan: 12, sloganGap: 6, sloganSpacing: '0.22em' },
  lg: { fontSize: 80, dot: 16, gap: 8, slogan: 13, sloganGap: 8, sloganSpacing: '0.25em' },
};

/**
 * Logo de fest.io. Renderiza el texto en HTML (no SVG) para que el navegador
 * calcule los anchos con la fuente real y todo quede centrado automáticamente.
 * El punto azul es un círculo CSS posicionado en línea con las letras.
 */
const Logo = ({ size = 'lg', showSlogan = true }: Props) => {
  const s = SIZES[size];

  return (
    <Box sx={{ display: 'inline-flex', flexDirection: 'column', alignItems: 'center' }}>
      <Box
        sx={{
          display: 'inline-flex',
          alignItems: 'center',
          fontFamily: 'inherit',
          fontWeight: 800,
          fontSize: `${s.fontSize}px`,
          lineHeight: 1,
          letterSpacing: '-0.02em',
        }}
      >
        <Box component="span" sx={{ color: '#0B0B0B' }}>
          fest
        </Box>

        <Box
          sx={{
            width: `${s.dot}px`,
            height: `${s.dot}px`,
            borderRadius: '50%',
            bgcolor: 'primary.main',
            mx: `${s.gap}px`,
            alignSelf: 'flex-end',
            mb: `${Math.round(s.fontSize * 0.12)}px`,
          }}
        />

        <Box component="span" sx={{ color: 'text.secondary' }}>
          io
        </Box>
      </Box>

      {showSlogan && (
        <Typography
          sx={{
            mt: `${s.sloganGap}px`,
            fontWeight: 500,
            fontSize: `${s.slogan}px`,
            letterSpacing: s.sloganSpacing,
            color: '#0B0B0B',
            textTransform: 'uppercase',
          }}
        >
          From concept to sold out
        </Typography>
      )}
    </Box>
  );
};

export default Logo;
