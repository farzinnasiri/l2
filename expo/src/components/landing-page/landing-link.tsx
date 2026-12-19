"use client";

import { createContext, useContext, type AnchorHTMLAttributes, type ReactNode } from "react";

type LandingLinkProps = Omit<AnchorHTMLAttributes<HTMLAnchorElement>, "href"> & { href: string };

type RenderLink = (props: LandingLinkProps) => ReactNode;
const LinkContext = createContext<RenderLink>(props => <a {...props} />);

export function LandingLink(props: LandingLinkProps) {
  const render = useContext(LinkContext);
  return render(props);
}
