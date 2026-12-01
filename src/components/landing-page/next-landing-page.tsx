"use client";

import Link from "next/link";
import LandingPage from "./landing-page";
import { LandingLinkProvider } from "./landing-link";

export default function NextLandingPage() {
  return <LandingLinkProvider render={props => <Link {...props} />}><LandingPage /></LandingLinkProvider>;
}
