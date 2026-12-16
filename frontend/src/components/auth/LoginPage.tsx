import React, { useState } from "react";
import { motion, useMotionValue, useSpring, useTransform } from "framer-motion";
import {
  ArrowRight,
  Compass,
  Lock,
  Mail,
  ShieldAlert,
  Truck,
  Wind,
} from "lucide-react";

interface LoginPageProps {
  onLogin: (user: { name: string; email: string; role: string }) => void;
}

export const LoginPage: React.FC<LoginPageProps> = ({ onLogin }) => {
  const [email, setEmail] = useState("dispatch@stormpath.ai");
  const [password, setPassword] = useState("stormpath2026");
  const [role, setRole] = useState<"Fleet Dispatcher" | "Lead Driver">(
    "Fleet Dispatcher"
  );
  const [error, setError] = useState<string | null>(null);

  // 3D mouse-tracking parallax values
  const mouseX = useMotionValue(0);
  const mouseY = useMotionValue(0);
  const smoothX = useSpring(mouseX, { stiffness: 140, damping: 20 });
  const smoothY = useSpring(mouseY, { stiffness: 140, damping: 20 });

  const rotateY = useTransform(smoothX, [-0.5, 0.5], [-14, 14]);
  const rotateX = useTransform(smoothY, [-0.5, 0.5], [12, -12]);
  const layerFloatX = useTransform(smoothX, [-0.5, 0.5], [-22, 22]);
  const layerFloatY = useTransform(smoothY, [-0.5, 0.5], [-18, 18]);

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const x = (e.clientX - rect.left) / rect.width - 0.5;
    const y = (e.clientY - rect.top) / rect.height - 0.5;
    mouseX.set(x);
    mouseY.set(y);
  };

  const handleMouseLeave = () => {
    mouseX.set(0);
    mouseY.set(0);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!email.trim() || !password.trim()) {
      setError("Please enter your credentials to enter the command center.");
      return;
    }
    const namePart = email.split("@")[0].replace(/[._-]/g, " ");
    const displayName =
      namePart.charAt(0).toUpperCase() + namePart.slice(1) || "Dispatcher";
    onLogin({ name: displayName, email: email.trim(), role });
  };

  return (
    <div
      onMouseMove={handleMouseMove}
      onMouseLeave={handleMouseLeave}
      className="min-h-screen bg-[#F4EFE3] text-[#18120E] relative overflow-hidden flex flex-col justify-between p-5 lg:p-10"
      style={{
        backgroundImage:
          "radial-gradient(#18120E 0.8px, transparent 0.8px)",
        backgroundSize: "24px 24px",
      }}
    >
      {/* Top Editorial Bar */}
      <div className="relative z-10 flex items-center justify-between border-b-[1.5px] border-[#18120E] pb-4 bg-[#F4EFE3]/90">
        <div className="flex items-center gap-3">
          <div className="h-10 w-10 bg-[#BA491B] border-[1.5px] border-[#18120E] shadow-[3px_3px_0_#18120E] flex items-center justify-center text-[#FAF6EC]">
            <ShieldAlert className="h-5 w-5" />
          </div>
          <div>
            <div className="font-display text-lg leading-none">
              STORMPATH <span className="text-[#BA491B]">AI</span>
            </div>
            <div className="font-editorial italic text-sm text-[#1C5D3B]">
              Freight Weather &amp; Risk Command
            </div>
          </div>
        </div>
        <div className="font-mono text-[10px] font-bold uppercase tracking-[0.2em] px-3 py-1.5 bg-[#FAF6EC] border-[1.5px] border-[#18120E] shadow-[2.5px_2.5px_0_#18120E]">
          PORTAL // AUTH_01
        </div>
      </div>

      {/* Main 3D Split Stage */}
      <div className="relative z-10 my-auto py-8 max-w-6xl w-full mx-auto grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
        {/* Left: Interactive 3D Isometric Corridor Stage */}
        <div
          className="lg:col-span-7 flex flex-col items-start justify-center"
          style={{ perspective: "1200px" }}
        >
          <div className="mb-6">
            <div className="font-mono text-[11px] font-bold uppercase tracking-[0.2em] text-[#BA491B] mb-2">
              INTELLIGENT FREIGHT DISPATCH
            </div>
            <h1 className="text-4xl sm:text-5xl xl:text-6xl leading-[0.95]">
              <span className="font-display block text-[#18120E]">
                Route the
              </span>
              <span className="font-display text-[#BA491B]">Storm</span>
              <span className="font-display text-[#18120E]"> &amp; </span>
              <span className="font-editorial italic text-5xl sm:text-6xl xl:text-7xl text-[#1C5D3B]">
                Outsmart
              </span>
              <span className="font-display block text-[#18120E]">
                the Risk.
              </span>
            </h1>
          </div>

          {/* 3D Tilting Telemetry Stage */}
          <motion.div
            style={{
              rotateX,
              rotateY,
              transformStyle: "preserve-3d",
            }}
            className="relative w-full max-w-xl"
          >
            {/* Base 3D Map Card */}
            <div className="bg-[#FAF6EC] border-[2px] border-[#18120E] shadow-[8px_8px_0_#18120E] p-5 relative">
              <div className="flex items-center justify-between border-b-[1.5px] border-[#18120E] pb-3 mb-4">
                <span className="font-mono text-[10px] font-bold uppercase tracking-wider text-[#18120E] flex items-center gap-1.5">
                  <Compass className="h-3.5 w-3.5 text-[#BA491B]" />
                  3D CORRIDOR TELEMETRY PREVIEW
                </span>
                <span className="px-2 py-0.5 bg-[#1C5D3B] text-[#FAF6EC] font-mono text-[9px] font-bold">
                  LIVE ENGINE
                </span>
              </div>

              {/* Stylized 3D Route & Checkpoint Grid */}
              <div className="h-40 bg-[#EBE3CF] border-[1.5px] border-[#18120E] relative overflow-hidden flex items-center justify-center">
                <svg
                  viewBox="0 0 400 140"
                  className="w-full h-full"
                  fill="none"
                >
                  <path
                    d="M 30 110 Q 120 20, 210 75 T 370 30"
                    stroke="#3B82F6"
                    strokeWidth="4"
                    strokeDasharray="6 4"
                  />
                  <path
                    d="M 30 110 Q 140 130, 230 60 T 370 30"
                    stroke="#1C5D3B"
                    strokeWidth="5"
                  />
                  <circle cx="30" cy="110" r="7" fill="#1C5D3B" stroke="#18120E" strokeWidth="2" />
                  <circle cx="145" cy="88" r="6" fill="#D97706" stroke="#18120E" strokeWidth="2" />
                  <circle cx="245" cy="58" r="6" fill="#1C5D3B" stroke="#18120E" strokeWidth="2" />
                  <circle cx="370" cy="30" r="7" fill="#BA491B" stroke="#18120E" strokeWidth="2" />
                </svg>

                {/* Floating 3D Layer 1 */}
                <motion.div
                  style={{
                    x: layerFloatX,
                    y: layerFloatY,
                    transform: "translateZ(45px)",
                  }}
                  className="absolute top-3 left-3 bg-[#FAF6EC] border-[1.5px] border-[#18120E] shadow-[3px_3px_0_#18120E] px-2.5 py-1.5 flex items-center gap-2"
                >
                  <Wind className="h-3.5 w-3.5 text-[#BA491B]" />
                  <div>
                    <div className="font-mono text-[9px] font-bold text-[#574D3F]">
                      LOAD RULE
                    </div>
                    <div className="font-mono text-[10px] font-bold text-[#18120E]">
                      &gt;30,000 LB GUARD
                    </div>
                  </div>
                </motion.div>

                {/* Floating 3D Layer 2 */}
                <motion.div
                  style={{
                    x: useTransform(layerFloatX, (v) => -v * 0.8),
                    y: useTransform(layerFloatY, (v) => -v * 0.8),
                    transform: "translateZ(65px)",
                  }}
                  className="absolute bottom-3 right-3 bg-[#1C5D3B] text-[#FAF6EC] border-[1.5px] border-[#18120E] shadow-[3px_3px_0_#18120E] px-2.5 py-1.5 flex items-center gap-2"
                >
                  <Truck className="h-3.5 w-3.5" />
                  <div className="font-mono text-[10px] font-bold">
                    ROUTE B • SAFEST
                  </div>
                </motion.div>
              </div>
            </div>
          </motion.div>
        </div>

        {/* Right: 3D Floating Login Card */}
        <div
          className="lg:col-span-5 flex justify-center lg:justify-end"
          style={{ perspective: "1000px" }}
        >
          <motion.form
            onSubmit={handleSubmit}
            initial={{ opacity: 0, y: 18, rotateX: 6 }}
            animate={{ opacity: 1, y: 0, rotateX: 0 }}
            transition={{ duration: 0.45, ease: "easeOut" }}
            whileHover={{ y: -3 }}
            className="w-full max-w-md bg-[#FAF6EC] border-[2px] border-[#18120E] shadow-[8px_8px_0_#18120E] p-6 sm:p-7 space-y-5"
          >
            <div className="border-b-[1.5px] border-[#18120E] pb-3">
              <div className="font-mono text-[10px] font-bold uppercase tracking-[0.18em] text-[#BA491B]">
                SIGN IN // COMMAND ACCESS
              </div>
              <h2 className="font-display text-2xl text-[#18120E] mt-1">
                Dispatch Login
              </h2>
              <p className="font-editorial italic text-base text-[#574D3F]">
                Access multi-route weather intelligence &amp; load telemetry.
              </p>
            </div>

            {/* Role Selector */}
            <div>
              <label className="block font-mono text-[10px] font-bold uppercase tracking-wider text-[#574D3F] mb-1.5">
                01 / Operator Role
              </label>
              <div className="grid grid-cols-2 gap-2">
                {(["Fleet Dispatcher", "Lead Driver"] as const).map((r) => (
                  <button
                    key={r}
                    type="button"
                    onClick={() => setRole(r)}
                    className={`py-2 px-3 font-mono text-[11px] font-bold border-[1.5px] border-[#18120E] cursor-pointer transition-all ${
                      role === r
                        ? "bg-[#1C5D3B] text-[#FAF6EC] shadow-[2.5px_2.5px_0_#18120E]"
                        : "bg-[#EBE3CF] text-[#18120E] hover:bg-[#DFD5BC]"
                    }`}
                  >
                    {r}
                  </button>
                ))}
              </div>
            </div>

            {/* Email */}
            <div>
              <label className="block font-mono text-[10px] font-bold uppercase tracking-wider text-[#574D3F] mb-1">
                02 / Operator Email
              </label>
              <div className="relative">
                <Mail className="h-4 w-4 text-[#574D3F] absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="dispatch@stormpath.ai"
                  className="w-full bg-[#F4EFE3] border-[1.5px] border-[#18120E] pl-9 pr-3 py-2.5 text-xs font-medium text-[#18120E] focus:outline-none focus:ring-2 focus:ring-[#BA491B]/30"
                />
              </div>
            </div>

            {/* Password */}
            <div>
              <label className="block font-mono text-[10px] font-bold uppercase tracking-wider text-[#574D3F] mb-1">
                03 / Access Passkey
              </label>
              <div className="relative">
                <Lock className="h-4 w-4 text-[#574D3F] absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full bg-[#F4EFE3] border-[1.5px] border-[#18120E] pl-9 pr-3 py-2.5 text-xs font-mono text-[#18120E] focus:outline-none focus:ring-2 focus:ring-[#BA491B]/30"
                />
              </div>
            </div>

            {error && (
              <div className="bg-[#7F1D1D] text-[#FAF6EC] border border-[#18120E] px-3 py-2 text-xs">
                {error}
              </div>
            )}

            <button
              type="submit"
              className="brutal-btn w-full py-3 px-4 font-mono font-bold text-xs uppercase tracking-[0.16em] flex items-center justify-center gap-2 cursor-pointer"
            >
              <span>ENTER COMMAND CENTER</span>
              <ArrowRight className="h-4 w-4" />
            </button>
          </motion.form>
        </div>
      </div>

      {/* Footer Note */}
      <div className="relative z-10 border-t-[1.5px] border-[#18120E] pt-3 flex flex-wrap items-center justify-between gap-2 font-mono text-[10px] text-[#574D3F]">
        <span>STORMPATH AI // WEATHER-AWARE FREIGHT INTELLIGENCE</span>
        <span>MOVE CURSOR TO INTERACT WITH 3D STAGE</span>
      </div>
    </div>
  );
};
