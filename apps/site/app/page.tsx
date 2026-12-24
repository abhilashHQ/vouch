import {
  ArrowRight,
  ArrowUpRight,
  FileDiff,
  GitPullRequest,
  KeyRound,
  Terminal,
} from 'lucide-react';
import type { ReactNode } from 'react';
import { BrandLogo, type LogoName } from '@/components/brand-logo';
import { CleanRun } from '@/components/clean-run';
import { DiffSquares, DiffStat } from '@/components/diff-stat';
import { Jobs } from '@/components/jobs';
import { Lanes } from '@/components/lanes';
import { Mark } from '@/components/mark';
import { Modes } from '@/components/modes';
import { Rig } from '@/components/rig';
import { Stage } from '@/components/stage';
import { SteelPlate } from '@/components/steel-plate';
import { Weigh } from '@/components/weigh';
import {
  ARCHITECTURE,
  DECISIONS,
  JENKINS_ISSUE,
  JENKINS_PR,
  LICENSE,
  REPO,
  RUN_IT,
  SECTIONS,
} from '@/lib/links';

const PROVIDERS: [LogoName, string][] = [
  ['github', 'GitHub'],
  ['anthropic', 'Anthropic'],
  ['openai', 'OpenAI'],
  ['gemini', 'Gemini'],
  ['openrouter', 'OpenRouter'],
  ['codex', 'Codex'],
];
const KEPT = [
  'create.ts',
  'accept.ts',
  'teams.ts',
  '0043.sql',
  'invite-form.tsx',
  'invites.test.ts',
];
const LEFT = ['debug.log', 'tmp-seed.ts', 'node_modules', '.cache', 'notes.txt', 'test.db'];
const DRILLS = [
  ['140 of 140', 'turns finished in an AWS spot interruption drill'],
  ['33 kills', 'across 12 turns in a chaos test, and all 12 came out correct'],
  ['100%', 'of turns survived a model outage, against 29 to 32% without the gateway'],
  ['$0.0003', 'infrastructure cost per turn, before model spend'],
];
const JENKINS = [
  ['2 files', 'changed, 30 lines added and 2 removed'],
  ['2 new tests', 'that fail on the old code and pass on the new'],
  ['530 of 530', 'frontend tests passing on a clean copy'],
];
const DETAILS: [string, ReactNode][] = [
  [
    'Isolation',
    'gVisor, with all Linux capabilities dropped and limits on memory, disk and processes',
  ],
  ['Network', 'On while dependencies install, then cut'],
  ['GitHub access', 'Short-lived tokens scoped to one repo, never sent to the sandbox'],
  ['Model keys', 'Held by a gateway, never on a sandbox host'],
  [
    'Codex',
    'The exception. It runs inside the sandbox, so your login and the network are there while it works, and both are gone before the tests run',
  ],
];

function Head({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="head">
      <h2>{title}</h2>
      <p className="lead">{children}</p>
    </div>
  );
}

function Tile({
  span,
  title,
  text,
  look = '',
  children,
}: {
  span: 4 | 5 | 7;
  title: string;
  text: string;
  look?: string;
  children: ReactNode;
}) {
  return (
    <article className={`span-${span}`}>
      <div className={`art ${look}`} aria-hidden>
        {children}
      </div>
      <h3>{title}</h3>
      <p>{text}</p>
    </article>
  );
}

function Dial() {
  const ticks = Array.from({ length: 41 }, (_, i) => {
    const angle = Math.PI * (1 - i / 40);
    const at = (r: number) => [
      (120 + Math.cos(angle) * r).toFixed(2),
      (122 - Math.sin(angle) * r).toFixed(2),
    ];
    const [x1, y1] = at(i % 5 ? 92 : 84);
    const [x2, y2] = at(102);
    return <line key={i} {...{ x1, y1, x2, y2 }} className={i > 34 ? 'hot' : undefined} />;
  });
  return (
    <svg viewBox="0 0 240 132">
      {ticks}
      <path d="M116 122 120 34 124 122Z" className="needle" />
      <circle cx="120" cy="122" r="8" className="hub" />
    </svg>
  );
}

export default function Landing() {
  return (
    <>
      <nav className="top" aria-label="Main">
        <div className="frame">
          <a className="brand" href="#top">
            <Mark size={22} />
            Tarebox
          </a>
          <div className="links">
            {SECTIONS.map((s) => (
              <a key={s.href} href={s.href}>
                {s.label}
              </a>
            ))}
            <a href={ARCHITECTURE}>Docs</a>
          </div>
          <a className="btn pri" href={REPO}>
            <BrandLogo name="github" />
            Get the code
          </a>
        </div>
      </nav>

      <main>
        <header className="frame hero" id="top">
          <h1>The software engineer that proves its work</h1>
          <p className="lead">
            Give Tarebox a feature, a migration or a mess to clean up. It plans, builds in its own
            cloud sandbox, and brings back a pull request your tests have already passed.
          </p>
          <div className="actions">
            <a className="btn pri lg" href={REPO}>
              <BrandLogo name="github" />
              Get the code
            </a>
            <a className="btn sec lg" href="#real">
              See a real run
            </a>
          </div>
          <Stage />
          <div className="works">
            <span className="muted">Works with</span>
            {PROVIDERS.map(([logo, name]) => (
              <div key={name}>
                <i className="coin">
                  <BrandLogo name={logo} size={24} />
                </i>
                <b>{name}</b>
              </div>
            ))}
          </div>
        </header>

        <section id="work">
          <div className="frame">
            <Head title="Hand over the whole job">
              Describe what you want the way you’d tell a teammate. Pick a weight to see an example.
            </Head>
            <Jobs />
          </div>
        </section>

        <section>
          <div className="frame">
            <Head title="Keep several jobs moving">
              Every chat has its own sandbox, so they don’t trip over each other. One that’s waiting
              on you frees its worker until you answer.
            </Head>
            <Lanes />
          </div>
        </section>

        <section>
          <div className="frame">
            <Modes />
          </div>
        </section>

        <section id="how">
          <div className="frame">
            <Head title="Every change gets tested twice">
              Leftover files and half-installed packages can make broken code look fine. So the run
              that counts happens in a sandbox the agent has never touched.
            </Head>
            <div className="pass">
              <div className="box">
                <header>
                  <Terminal size={16} className="faint" />
                  Agent sandbox
                </header>
                <div className="junk mono" aria-hidden>
                  {KEPT.map((f) => (
                    <span key={f} className="keep">
                      {f}
                    </span>
                  ))}
                  {LEFT.map((f) => (
                    <span key={f}>{f}</span>
                  ))}
                </div>
                <p className="cap">
                  <b>It builds here</b>
                  It can make a mess. None of it carries over.
                </p>
              </div>
              <div className="through">
                <ArrowRight size={16} />
                <div className="slip">
                  <FileDiff size={16} />
                  <b>Diff</b>
                  <DiffStat add={54} del={1} />
                </div>
                <ArrowRight size={16} />
                <p className="cap">
                  <b>Only the diff leaves</b>
                  Checked for secrets, workflow edits and rewritten tests.
                </p>
              </div>
              <CleanRun />
            </div>
            <p className="note">
              If no clean copy of your dependencies is ready yet, the tests run in the agent’s
              sandbox and the result says so.
            </p>
          </div>
        </section>

        <section>
          <div className="frame">
            <Head title="Try to sneak something past it">
              The diff has to balance before a pull request can open. Go ahead, slip in something it
              shouldn’t have.
            </Head>
            <Weigh />
          </div>
        </section>

        <section id="real">
          <div className="frame columns">
            <div className="side">
              <h2>It fixed a real Jenkins bug</h2>
              <p className="lead">
                I gave it an open issue from the Jenkins pipeline graph plugin. When a build failed,
                the page jumped to an early failure that had been ignored, and hid the one that
                mattered.
              </p>
              <div className="actions">
                <a className="btn pri lg" href={JENKINS_PR}>
                  <GitPullRequest size={16} />
                  Read the pull request
                </a>
              </div>
            </div>
            <div className="main">
              <dl className="facts">
                {JENKINS.map(([figure, label]) => (
                  <div key={figure}>
                    <dt>{figure}</dt>
                    <dd>{label}</dd>
                  </div>
                ))}
              </dl>
              <p className="note">
                The pull request is on my fork and hasn’t been sent to the Jenkins project.{' '}
                <a href={JENKINS_ISSUE}>Read the original issue</a>
              </p>
            </div>
          </div>
        </section>

        <section className="dark">
          <div className="frame">
            <Rig />
            <dl className="stats">
              {DRILLS.map(([figure, label]) => (
                <div key={figure}>
                  <dt>{figure}</dt>
                  <dd>{label}</dd>
                </div>
              ))}
            </dl>
            <p className="note">
              Measured with a scripted mock model and a fake model provider, so these numbers cover
              the system alone. <a href={DECISIONS}>Read how each one was run</a>
            </p>
          </div>
        </section>

        <section>
          <div className="frame">
            <Head title="The parts around the code">
              Writing it is half the job. This is what keeps the other half tidy.
            </Head>
            <div className="bento">
              <Tile
                span={7}
                title="Ends in a normal pull request"
                text="It lands in GitHub like anyone else’s, so your reviews and CI still apply."
              >
                <div className="pull">
                  <header>
                    <BrandLogo name="github" size={20} />
                    <span className="muted">acme/storefront</span>
                  </header>
                  <b>
                    Add team invites with links that expire in 7 days{' '}
                    <span className="muted">#128</span>
                  </b>
                  <div className="state">
                    <span className="open">
                      <GitPullRequest size={12} />
                      Open
                    </span>
                    <span className="muted">
                      into <span className="mono">main</span> from{' '}
                      <span className="mono">tarebox/team-invites-4f2a91</span>
                    </span>
                  </div>
                  <footer>
                    <span>1 commit</span>
                    <span>6 files</span>
                    <DiffSquares add={54} del={1} />
                    <DiffStat add={54} del={1} />
                  </footer>
                </div>
              </Tile>
              <Tile
                span={5}
                look="message"
                title="Writes the commit, you get the last word"
                text="Change the draft or throw it out."
              >
                <span className="muted">Commit message</span>
                <p>
                  <s>Update teams files</s>
                </p>
                <p>
                  Add team invites with links that expire in 7 days
                  <i className="caret" />
                </p>
              </Tile>
              <Tile
                span={4}
                look="follow"
                title="Remembers the job"
                text="Follow-ups build on the changes it already made."
              >
                <p className="say">Add team invites</p>
                <p className="say">Make them expire in 3 days</p>
                <p className="say">Now let admins resend one</p>
              </Tile>
              <Tile
                span={4}
                look="dial"
                title="Stays on budget"
                text="Set a daily cap on model spend, and the gateway checks it before every call."
              >
                <Dial />
              </Tile>
              <Tile
                span={4}
                look="plate"
                title="Yours to run"
                text="Read the source, change it, host it yourself."
              >
                <SteelPlate />
                <div>
                  <b>MIT</b>
                  <span>Licensed</span>
                </div>
              </Tile>
            </div>
          </div>
        </section>

        <section id="security">
          <div className="frame columns">
            <div className="side">
              <h2>Your code runs in a locked box</h2>
              <p className="lead">Untrusted code only ever runs inside the sandbox.</p>
              <div className="nest" aria-hidden>
                <div className="keys">
                  <span>
                    <KeyRound size={16} />
                    GitHub token
                  </span>
                  <span>
                    <KeyRound size={16} />
                    Model keys
                  </span>
                </div>
                <div className="ring">
                  gVisor
                  <div className="ring">
                    No Linux capabilities
                    <div className="ring">
                      No network after install
                      <div className="core">
                        <Terminal size={16} />
                        Agent’s code
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
            <dl className="main details">
              {DETAILS.map(([term, text]) => (
                <div key={term}>
                  <dt>{term}</dt>
                  <dd>{text}</dd>
                </div>
              ))}
            </dl>
          </div>
        </section>

        <section>
          <div className="frame">
            <div className="last">
              <SteelPlate />
              <div className="brief">
                <h2>What have you been putting off?</h2>
                <p className="lead">
                  Tarebox is open source. Run it on your own machine, with your own model.
                </p>
                <div className="actions">
                  <a className="btn pri lg" href={REPO}>
                    <BrandLogo name="github" />
                    Get the code
                  </a>
                  <a className="btn sec lg" href={RUN_IT}>
                    Read the setup steps
                    <ArrowUpRight size={16} />
                  </a>
                </div>
              </div>
            </div>
          </div>
        </section>
      </main>

      <footer className="bottom">
        <div className="frame">
          <div className="map">
            <div className="about">
              <span className="brand">
                <Mark size={22} />
                Tarebox
              </span>
              <p>Built by a CS student in Hyderabad.</p>
            </div>
            <nav aria-label="Product">
              <b>Product</b>
              {SECTIONS.map((s) => (
                <a key={s.href} href={s.href}>
                  {s.label}
                </a>
              ))}
            </nav>
            <nav aria-label="Source">
              <b>Source</b>
              <a href={REPO}>GitHub</a>
              <a href={ARCHITECTURE}>Architecture</a>
              <a href={DECISIONS}>Decisions</a>
              <a href={LICENSE}>MIT license</a>
            </nav>
          </div>
          <div className="word" aria-hidden>
            Tarebox
          </div>
        </div>
      </footer>
    </>
  );
}
