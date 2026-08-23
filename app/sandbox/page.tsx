import { GlobalHeader, SiteFooter } from '@/components/shell/global-header';
import { SandboxWorkbench } from './sandbox-workbench';

export default function SandboxPage() {
  return (
    <div className="site-frame">
      <GlobalHeader current="projects" />
      <main className="sandbox-page" id="main-content">
        <SandboxWorkbench />
      </main>
      <SiteFooter />
    </div>
  );
}
