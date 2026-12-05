import { capstone } from '@/data/capstone';

/** Static, keyboard-accessible entry points. The artwork responds entirely in CSS.
 *  Each card is an article whose title is the link; the link's ::after covers
 *  the card, so the whole surface clicks while the link's name stays its
 *  title (a whole-card <a> named by aria-labelledby hides most of its visible
 *  text from that name, which axe fails as label-content-name-mismatch). */
export default function SelectedWork() {
  return (
    <section id="selected-work" className="selected-work" aria-labelledby="selected-work-heading">
      <div className="container mx-auto px-6">
        <div className="selected-work-heading">
          <div>
            <p className="selected-work-eyebrow">A few places to begin</p>
            <h2 id="selected-work-heading">Serious curiosity.<br /><span>Playful execution.</span></h2>
          </div>
          <p>Explore the work.<br />Then play with the ideas.</p>
        </div>

        <div className="selected-work-grid">
          <article className="work-door work-door-film vt-capstone">
            <div className="work-door-top"><span>01 / Education &amp; storytelling</span><span className="work-door-arrow" aria-hidden="true">↗</span></div>
            <div className="work-film-art" aria-hidden="true">
              <span className="work-film-frame work-film-frame-back" />
              <span className="work-film-frame work-film-frame-middle" />
              <span className="work-film-frame work-film-frame-front"><span>SEE THE<br /><em>whole</em><br />PERSON.</span></span>
            </div>
            <div className="work-door-copy">
              <p className="selected-work-eyebrow">A five-part educational video series</p>
              <h3><a className="work-door-link" href="/capstone" aria-describedby="work-film-description">{capstone.shortTitle}</a></h3>
              <p id="work-film-description">Making the higher-education journey of thrice-exceptional Black male students visible.</p>
              <span className="work-door-action" aria-hidden="true">Explore the capstone <span>↗</span></span>
            </div>
          </article>

          <article className="work-door work-door-play">
            <div className="work-door-top"><span>02 / Research you can touch</span><span className="work-door-arrow" aria-hidden="true">↗</span></div>
            <div className="work-play-art" aria-hidden="true">
              <span className="work-play-orbit work-play-orbit-outer" />
              <span className="work-play-orbit work-play-orbit-inner" />
              <span className="work-play-core">what<br /><em>if?</em></span>
              <span className="work-play-point work-play-point-one" />
              <span className="work-play-point work-play-point-two" />
            </div>
            <div className="work-door-copy">
              <p className="selected-work-eyebrow">Interactive companions to the research</p>
              <h3><a className="work-door-link" href="#research-playground" aria-describedby="work-play-description">Follow your curiosity.</a></h3>
              <p id="work-play-description">Chase a robot. Think divergently. Keep a conversation alive. Explore ideas by playing with them.</p>
              <span className="work-door-action" aria-hidden="true">Enter the playground <span>↗</span></span>
            </div>
          </article>
        </div>
        <div className="selected-work-footer"><a href="#contact">Have something in mind? Let’s talk <span aria-hidden="true">↗</span></a></div>
      </div>
    </section>
  );
}
