export default function PageBanner({ title, sub, img, pos }: { title: string; sub: string; img: string; pos: string }) {
  return (
    <section className="banner">
      <img className="cover" src={img} alt="" aria-hidden="true" style={{ objectPosition: pos }} />
      <div className="banner-fade" aria-hidden="true" />
      <div className="banner-body">
        <div className="banner-title">{title}</div>
        <div className="banner-sub">{sub}</div>
      </div>
    </section>
  );
}
