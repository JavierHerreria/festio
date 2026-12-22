import { useState } from 'react';
import {
  Box,
  Button,
  Divider,
  IconButton,
  ListItemIcon,
  ListItemText,
  Menu,
  MenuItem,
  Typography,
} from '@mui/material';
import { useNavigate } from 'react-router-dom';
import AccountCircleIcon from '@mui/icons-material/AccountCircle';
import KeyboardArrowDownIcon from '@mui/icons-material/KeyboardArrowDown';
import ConfirmationNumberOutlinedIcon from '@mui/icons-material/ConfirmationNumberOutlined';
import PersonOutlineOutlinedIcon from '@mui/icons-material/PersonOutlineOutlined';
import LogoutOutlinedIcon from '@mui/icons-material/LogoutOutlined';
import { clearStoredSession, useStoredUser } from '../utils/auth';

type Variant = 'navbar' | 'inline';

type Props = {
  /**
   * 'navbar' = pill grande con icono+nombre+chevron (estilo del navbar público).
   * 'inline' = botón compacto outlined para usar dentro de la cabecera de un panel.
   */
  variant?: Variant;
};

const UserMenu = ({ variant = 'navbar' }: Props) => {
  const navigate = useNavigate();
  const user = useStoredUser();
  const [anchorEl, setAnchorEl] = useState<HTMLElement | null>(null);

  if (!user) return null;

  const displayName = user.nombre || user.correo || 'Usuario';

  const handleOpen = (e: React.MouseEvent<HTMLElement>): void => setAnchorEl(e.currentTarget);
  const handleClose = (): void => setAnchorEl(null);

  const handleNavigate = (to: string): void => { handleClose(); navigate(to); };
  const handleLogout = (): void => { handleClose(); clearStoredSession(); navigate('/login'); };

  const trigger = variant === 'navbar' ? (
    <IconButton
      onClick={handleOpen}
      size="small"
      disableRipple
      sx={{
        display: 'flex', alignItems: 'center', gap: 0.75,
        borderRadius: 2, px: 1.25, py: 0.75,
        '&:hover': { bgcolor: 'action.hover' },
      }}
    >
      <AccountCircleIcon sx={{ color: 'text.secondary', fontSize: 22 }} />
      <Typography
        variant="body2"
        sx={{ fontWeight: 500, color: 'text.primary', maxWidth: 160, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}
      >
        {displayName}
      </Typography>
      <KeyboardArrowDownIcon sx={{ color: 'text.secondary', fontSize: 18 }} />
    </IconButton>
  ) : (
    <Button
      variant="outlined"
      size="small"
      color="inherit"
      onClick={handleOpen}
      startIcon={<AccountCircleIcon fontSize="small" />}
      endIcon={<KeyboardArrowDownIcon fontSize="small" />}
      sx={{ color: 'text.secondary', borderColor: 'divider', textTransform: 'none' }}
    >
      <Box component="span" sx={{ maxWidth: 140, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
        {displayName}
      </Box>
    </Button>
  );

  // ADMIN no tiene perfil editable (no es ni cliente ni empresa).
  const muestraPerfil = user.rol === 'CLIENTE' || user.rol === 'EMPRESA';
  const muestraEntradas = user.rol === 'CLIENTE';

  return (
    <>
      {trigger}
      <Menu
        anchorEl={anchorEl}
        open={Boolean(anchorEl)}
        onClose={handleClose}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
        transformOrigin={{ vertical: 'top', horizontal: 'right' }}
        slotProps={{ paper: { sx: { mt: 0.5, minWidth: 200 } } }}
      >
        <Box sx={{ px: 2, py: 1.25 }}>
          <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 600, display: 'block' }}>
            Sesión iniciada como
          </Typography>
          <Typography variant="body2" sx={{ fontWeight: 600, mt: 0.25 }} noWrap>
            {displayName}
          </Typography>
        </Box>
        <Divider />

        {muestraEntradas && (
          <MenuItem onClick={() => handleNavigate('/historial')}>
            <ListItemIcon><ConfirmationNumberOutlinedIcon fontSize="small" /></ListItemIcon>
            <ListItemText>Mis entradas</ListItemText>
          </MenuItem>
        )}

        {muestraPerfil && (
          <MenuItem onClick={() => handleNavigate('/perfil')}>
            <ListItemIcon><PersonOutlineOutlinedIcon fontSize="small" /></ListItemIcon>
            <ListItemText>Modificar datos</ListItemText>
          </MenuItem>
        )}

        <MenuItem onClick={handleLogout} sx={{ color: 'error.main', fontWeight: 500, mt: 0.5 }}>
          <ListItemIcon><LogoutOutlinedIcon fontSize="small" sx={{ color: 'error.main' }} /></ListItemIcon>
          <ListItemText>Cerrar sesión</ListItemText>
        </MenuItem>
      </Menu>
    </>
  );
};

export default UserMenu;
