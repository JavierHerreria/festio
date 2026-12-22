import { AppBar, Box, Button, Toolbar } from '@mui/material';
import { useNavigate, Link } from 'react-router-dom';
import { useStoredUser } from '../utils/auth';
import Logo from './Logo';
import UserMenu from './UserMenu';

const Navbar = () => {
  const navigate = useNavigate();
  const user = useStoredUser();

  return (
    <AppBar
      position="sticky"
      elevation={0}
      sx={{
        bgcolor: 'background.paper',
        borderBottom: '1px solid',
        borderColor: 'divider',
      }}
    >
      <Toolbar sx={{ justifyContent: 'space-between', minHeight: { xs: 56, sm: 64 } }}>

        {/* Logo */}
        <Box component={Link} to="/" sx={{ textDecoration: 'none', lineHeight: 0 }}>
          <Logo size="sm" showSlogan={false} />
        </Box>

        {/* Acciones */}
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
          {user ? (
            <UserMenu variant="navbar" />
          ) : (
            <>
              <Button
                variant="text"
                color="inherit"
                onClick={() => navigate('/register')}
                sx={{ color: 'text.secondary', fontWeight: 500 }}
              >
                Registro
              </Button>
              <Button
                variant="contained"
                onClick={() => navigate('/login')}
                sx={{ px: 2.5 }}
              >
                Entrar
              </Button>
            </>
          )}
        </Box>
      </Toolbar>
    </AppBar>
  );
};

export default Navbar;
