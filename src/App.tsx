import React, { useState } from 'react';
import LoginPage from './components/LoginPage';
import OrganizerDashboard from './components/OrganizerDashboard';
import { User as UserType } from './types';

function App() {
  const [currentUser, setCurrentUser] = useState<UserType | null>(null);

  const handleLogin = (user: UserType) => {
    if (user.role === 'organizer') {
      setCurrentUser(user);
    }
  };

  const handleLogout = () => {
    setCurrentUser(null);
  };

  return (
    <div className="min-h-screen bg-[#0a0f1a] relative overflow-hidden font-body">
      {/* Global Background Elements - GPU Accelerated */}
      <div className="fixed inset-0 pointer-events-none z-0 overflow-hidden">
        <div 
          className="absolute top-[-20%] left-[-10%] w-[60%] h-[60%] bg-blue-600/40 rounded-full blur-[120px] animate-pulse" 
          style={{ willChange: 'transform', transform: 'translateZ(0)' }}
        ></div>
        <div 
          className="absolute bottom-[-20%] right-[-10%] w-[60%] h-[60%] bg-pink-500/40 rounded-full blur-[120px] animate-pulse" 
          style={{ animationDelay: '2s', willChange: 'transform', transform: 'translateZ(0)' }}
        ></div>
        <div 
          className="absolute top-[40%] left-[30%] w-[40%] h-[40%] bg-white/10 rounded-full blur-[100px] animate-pulse" 
          style={{ animationDelay: '1s', willChange: 'transform', transform: 'translateZ(0)' }}
        ></div>
        <div className="absolute inset-0 bg-gradient-to-br from-blue-900/40 via-transparent to-pink-900/40 opacity-50"></div>
      </div>

      <div className="relative z-10 w-full min-h-screen">
        {!currentUser ? (
          <LoginPage onLogin={handleLogin} />
        ) : (
          <OrganizerDashboard user={currentUser} onLogout={handleLogout} />
        )}
      </div>
    </div>
  );
}

export default App;

