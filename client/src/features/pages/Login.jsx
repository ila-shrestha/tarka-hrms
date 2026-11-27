"use client";
import { useState } from "react";
import Button from "../../components/ui/button";
import Input from "../../components/ui/input";
import Card from "../../components/ui/card";

function Login({ onLogin }) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");

  function handleSubmit(e) {
    e.preventDefault();
    onLogin();
  }

  return (
    <div className="login-page">
      <div className="login-container">

        <div className="login-heading">
          <h1>Synergy</h1>
          <h3>An Outstanding Way to Excellence</h3>
          <p>Human Resource Management System</p>
        </div>

        <Card className="login-card">
          <h2>Welcome back</h2>
          <p className="login-description">
            Sign in to access your workspace.
          </p>

          <form onSubmit={handleSubmit}>
            <Input
              label="Email address"
              type="email"
              name="email"
              placeholder="Enter your email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />

            <Input
              label="Password"
              type="password"
              name="password"
              placeholder="Enter your password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
            />

            <Button type="submit" className="login-button">
              Sign in
            </Button>
          </form>
        </Card>

        <p className="login-footer">
          © synergy. All rights reserved.
        </p>

      </div>
    </div>
  );
}

export default Login;
