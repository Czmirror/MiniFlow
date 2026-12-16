/** 申請・承認の流れを紹介する静的なページ。業務アプリの認証やデータ取得は行わない。 */
import Image from "next/image";
import styles from "./PublicHomepage.module.css";

const repository = "https://github.com/Czmirror/MiniFlow";

export function PublicHomepage() {
  return (
    <div className={styles.page}>
      <a className={styles.skip} href="#main-content">本文へ移動</a>
      <header className={styles.header}>
        <div className={styles.headerInner}>
          <a className={styles.brand} href="/">MiniFlow</a>
          <nav className={styles.nav} aria-label="トップページ">
            <a href="#features">機能</a>
            <a href="#design">設計について</a>
            <a href="#development">開発記録</a>
          </nav>
          <a className={styles.login} href="/app">ログイン</a>
        </div>
      </header>

      <main id="main-content">
        <section className={styles.hero} aria-labelledby="hero-title">
          <div className={styles.inner}>
            <p className={styles.eyebrow}>MiniFlow / 承認ワークフロー</p>
            <h1 id="hero-title">判断に必要なことを、<br />ひとつの画面に。</h1>
            <p className={styles.lead}>申請内容、現在の状態、承認履歴。次の判断に迷わないワークフロー。</p>
            <div className={styles.actions}>
              <a className={styles.primary} href="#features">機能を見る</a>
              <a href={repository}>ソースコードを見る <span aria-hidden="true">→</span></a>
            </div>
          </div>
        </section>

        <figure className={styles.preview}>
          <Image src="/homepage/request-detail.png" width={1280} height={900}
            alt="承認済みの申請詳細に、備品購入の本文、現在の状態、承認履歴が表示されている画面"
            sizes="(max-width: 1248px) calc(100vw - 2rem), 1216px" priority unoptimized />
          <figcaption>申請詳細の画面例（架空データ）</figcaption>
        </figure>

        <section id="features" className={styles.section}>
          <p className={styles.kicker}>MiniFlowについて</p>
          <div className={styles.intro}>
            <h2>小さな申請にも、<br />確かな流れを。</h2>
            <p>備品の購入や研修の参加など、チーム内の申請をひとつの場所へ。下書きから提出、承認・差し戻しまで、内容と判断の履歴を確認できます。</p>
          </div>
          <div id="design" className={styles.roles}>
            <div><h3>申請する人へ</h3><p>いまの状態と差し戻し理由を確認し、必要な箇所を修正して再申請できます。</p></div>
            <div><h3>判断する人へ</h3><p>申請の本文と承認履歴を見比べ、役割に応じて承認や差し戻しができます。</p></div>
          </div>
        </section>

        <section id="development" className={styles.development}>
          <div>
            <h2>実装と検証の記録を公開</h2>
            <p><a href={`${repository}/blob/main/README.md`}>技術構成と検証手順</a>と、<a href={`${repository}/tree/main/docs/work`}>開発記録</a>を確認できます。</p>
          </div>
          <ul className={styles.stack} aria-label="使用技術">
            <li>TypeScript</li><li>Next.js</li><li>Fastify</li><li>PostgreSQL</li>
          </ul>
        </section>
      </main>

      <footer className={styles.footer}>
        <div className={styles.footerInner}>
          <span className={styles.brand}>MiniFlow</span>
          <a href={repository}>GitHubで見る <span aria-hidden="true">→</span></a>
        </div>
      </footer>
    </div>
  );
}
