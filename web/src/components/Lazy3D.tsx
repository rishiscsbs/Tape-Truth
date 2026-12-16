import { Component, Suspense, type ReactNode } from "react";
import { hasWebGL } from "../lib/webgl";

/** Shows `fallback` while a 3D chunk loads, if it fails, or if WebGL is unavailable. */
export class Lazy3D extends Component<{ fallback: ReactNode; children: ReactNode }, { failed: boolean }> {
  state = { failed: !hasWebGL() };
  static getDerivedStateFromError = () => ({ failed: true });
  render() {
    const { fallback, children } = this.props;
    return this.state.failed ? fallback : <Suspense fallback={fallback}>{children}</Suspense>;
  }
}
