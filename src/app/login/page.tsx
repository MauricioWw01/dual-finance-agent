import { LoginForm } from "@/components/forms";

export default function Login() {
  return (
    <div className="login-screen">
      <img src="/brand/logo-login.png" alt="MPilot - Seu agente financeiro inteligente" className="login-logo" width={428} height={224} />
      <div className="card login">
        <h1>Entrar</h1>
        <LoginForm />
      </div>
    </div>
  );
}