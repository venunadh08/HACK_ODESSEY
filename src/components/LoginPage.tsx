import React, { useState, useEffect } from 'react';
import { Users, AlertCircle } from 'lucide-react';
import { User } from '../types';
import gfgLogo from '/ACM_LOGO.png';
import autoLogo from '/auto.jpg';
import acm_logo from '/acm_w.png';
import { X } from 'lucide-react';

// The parseCSV function is needed again to process the file
function parseCSV(csvText: string): any[] {
  const lines = csvText.trim().split('\n');
  if (lines.length < 2) return [];
  const headers = lines[0].split(',').map(h => h.trim().toLowerCase());
  return lines.slice(1).map(line => {
    const values = line.split(',').map(v => v.trim());
    const obj: any = {};
    headers.forEach((header, i) => {
      obj[header] = values[i];
    });
    return obj;
  });
}

interface LoginPageProps {
  onLogin: (user: User) => void;
}

const LoginPage: React.FC<LoginPageProps> = ({ onLogin }) => {
  const [email, setEmail] = useState('');
  const [error, setError] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [organizers, setOrganizers] = useState<any[]>([]);

  // useEffect is added back to fetch the Organizers.csv file on component load
  useEffect(() => {
    const loadOrganizers = async () => {
      try {
        const response = await fetch(`${import.meta.env.BASE_URL}Organizers.csv`);
        if (response.ok) {
          const organizersText = await response.text();
          setOrganizers(parseCSV(organizersText));
        } else {
          console.error("Failed to fetch Organizers.csv");
        }
      } catch (err) {
        console.error("Error loading Organizers.csv", err);
      }
    };
    loadOrganizers();
  }, []);

  // handleSubmit now checks the email against the state populated from the CSV
  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setIsLoading(true);

    const organizer = organizers.find(o => o.email && o.email.toLowerCase() === email.trim().toLowerCase());

    if (organizer) {
      onLogin({
        id: email.split('@')[0],
        email: email,
        role: 'organizer',
        name: organizer.name || email.split('@')[0],
      });
    } else {
      setError('Organizer not found or not authorized.');
    }
    setIsLoading(false);
  };

  return (
    <div className="min-h-screen w-full flex items-center justify-center p-4">
      <div className="relative z-10 w-full max-w-md mx-auto py-12">
      <div className="text-center mb-10">
          <div className="mb-6 flex flex-row items-center justify-center gap-3 sm:gap-6 transform hover:scale-105 transition-transform duration-500">
            <img src={gfgLogo} alt="ACM Logo" className="h-16 sm:h-24 drop-shadow-[0_0_15px_rgba(255,255,255,0.2)]" />
            <X className="w-4 h-4 sm:w-6 sm:h-6 text-gfg-gold/50" />
            <img src={acm_logo} alt="Partner Logo" className="h-16 sm:h-24 rounded-xl border border-white/10 shadow-lg" />
          </div>

          <div className="space-y-2">
            <p className="text-gfg-text-light/60 text-xs sm:text-sm font-heading uppercase tracking-[0.3em] mb-2 animate-fade-in">ACM KARE PRESENTS</p>

            <h1 className="text-4xl sm:text-6xl font-extrabold text-gfg-text-light font-heading mb-4 tracking-tighter flex flex-wrap items-center justify-center gap-2">
              <span className="drop-shadow-[0_0_10px_rgba(255,255,255,0.3)] uppercase">HACK</span>
              <span className="relative">
                <span className="absolute inset-0 bg-gfg-gold/20 blur-xl animate-pulse"></span>
                <span className="relative bg-gradient-to-br from-gfg-gold to-[#f0b20a] text-black px-4 py-0 sm:py-1 rounded-sm leading-none inline-block shadow-[0_0_20px_rgba(240,178,10,0.4)] border border-gfg-gold/50 font-black">
                  ODESSEY
                </span>
              </span>
              <span className="drop-shadow-[0_0_10px_rgba(255,255,255,0.3)]">3.0</span>
            </h1>

            <div className="flex items-center justify-center gap-3">
              <div className="h-[1px] w-8 bg-gradient-to-r from-transparent to-gfg-gold/50"></div>
              <p className="text-gfg-gold text-xs sm:text-sm font-heading uppercase tracking-[0.4em] font-bold">ATTENDANCE SYSTEM</p>
              <div className="h-[1px] w-8 bg-gradient-to-l from-transparent to-gfg-gold/50"></div>
            </div>
          </div>
        </div>

        <div className="bg-white/5 backdrop-blur-xl rounded-2xl shadow-[0_20px_50px_rgba(0,0,0,0.5)] border border-white/10 overflow-hidden relative group">
          <div className="absolute inset-0 bg-gradient-to-br from-gfg-gold/5 to-transparent pointer-events-none"></div>

          <div className="bg-gradient-to-r from-[#1a1a1a] to-black p-5 border-b border-white/5">
            <h2 className="text-sm font-bold text-gfg-gold text-center font-heading tracking-[0.5em] uppercase">ORGANIZER ACCESS</h2>
          </div>

          <form onSubmit={handleSubmit} className="p-8 space-y-6 relative z-10">
            <div>
              <label htmlFor="email" className="block text-xs font-heading font-bold text-gfg-text-light/50 mb-3 tracking-[0.2em] uppercase">ORGANIZER EMAIL</label>
              <div className="relative group">
                <input
                  type="email" id="email" value={email}
                  onChange={(e: React.ChangeEvent<HTMLInputElement>) => setEmail(e.target.value)}
                  className="w-full px-4 py-4 bg-black/40 border border-white/10 rounded-xl text-gfg-text-light placeholder-white/20 focus:border-gfg-gold/50 focus:ring-1 focus:ring-gfg-gold/30 outline-none transition-all duration-300 font-body text-base"
                  placeholder="your_regno@klu.ac.in"
                  disabled={isLoading}
                />
                <div className="absolute inset-0 rounded-xl bg-gfg-gold/5 opacity-0 group-focus-within:opacity-100 transition-opacity pointer-events-none"></div>
              </div>
            </div>

            {error && (
              <div className="flex items-center space-x-3 text-red-400 bg-red-500/10 p-4 rounded-xl border border-red-500/20 animate-shake">
                <AlertCircle className="w-5 h-5 flex-shrink-0" />
                <span className="text-sm font-body font-medium">{error}</span>
              </div>
            )}

            <button type="submit" disabled={isLoading}
              className="w-full relative overflow-hidden bg-gfg-gold hover:bg-[#f0b20a] text-black py-4 px-6 rounded-xl font-black font-heading shadow-[0_10px_20px_rgba(240,178,10,0.2)] hover:shadow-[0_15px_30px_rgba(240,178,10,0.4)] uppercase tracking-[0.2em] disabled:opacity-50 disabled:cursor-not-allowed transition-all active:scale-[0.98] group"
            >
              <span className="relative z-10 flex items-center justify-center gap-2">
                {isLoading ? (
                  <>
                    <div className="w-4 h-4 border-2 border-black/30 border-t-black rounded-full animate-spin"></div>
                    VERIFYING...
                  </>
                ) : 'AUTHENTICATE'}
              </span>
              <div className="absolute inset-0 bg-gradient-to-r from-transparent via-white/20 to-transparent translate-x-[-100%] group-hover:translate-x-[100%] transition-transform duration-700 pointer-events-none"></div>
            </button>
          </form>

          <div className="px-8 pb-6 justify-center flex">
            <div className="flex items-center gap-2 opacity-30 text-[10px] text-white font-heading tracking-widest uppercase">
            </div>
          </div>
      </div>

      <style>{`
        @keyframes fade-in {
          from { opacity: 0; transform: translateY(-10px); }
          to { opacity: 0.6; transform: translateY(0); }
        }
        @keyframes shake {
          0%, 100% { transform: translateX(0); }
          25% { transform: translateX(-5px); }
          75% { transform: translateX(5px); }
        }
        .animate-shake { animation: shake 0.4s ease-in-out; }
        .animate-fade-in { animation: fade-in 1s ease-out forwards; }
      `}</style>
      </div>
    </div>
  );
};

export default LoginPage;

