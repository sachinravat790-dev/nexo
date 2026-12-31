import { createContext, useState, useEffect, useContext } from 'react';
import apiClient from '../api/apiClient';

const AuthContext = createContext();

const getActiveToken = () =>
  sessionStorage.getItem('nexo_tab_token') || localStorage.getItem('nexo_token') || null;

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [token, setToken] = useState(getActiveToken);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const currentToken = getActiveToken();
    if (currentToken) {
      // Pin the resolved token to this tab so signing in elsewhere won't hijack this tab's role
      if (!sessionStorage.getItem('nexo_tab_token')) {
        sessionStorage.setItem('nexo_tab_token', currentToken);
      }
      apiClient
        .get('/auth/me')
        .then((res) => {
          if (res.data.success) {
            setUser(res.data.user);
          }
        })
        .catch(() => {
          logout();
        })
        .finally(() => setLoading(false));
    } else {
      setLoading(false);
    }
  }, [token]);

  const login = (userData, userToken) => {
    sessionStorage.setItem('nexo_tab_token', userToken);
    localStorage.setItem('nexo_token', userToken);
    setUser(userData);
    setToken(userToken);
  };

  const logout = () => {
    setUser(null);
    setToken(null);
    sessionStorage.removeItem('nexo_tab_token');
    localStorage.removeItem('nexo_token');
  };

  return (
    <AuthContext.Provider value={{ user, token, login, logout, loading }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => useContext(AuthContext);
