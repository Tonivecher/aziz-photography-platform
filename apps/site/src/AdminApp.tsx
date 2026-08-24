import { useEffect, useState, type FormEvent } from "react";
import type { Photo, SiteSettings } from "./types";

async function request<T>(url: string, options?: RequestInit): Promise<T> {
  const response = await fetch(url, options);
  const data = (await response.json()) as T & { error?: string };
  if (!response.ok) throw new Error(data.error || "Не удалось выполнить запрос");
  return data;
}

function Login({ onSuccess }: { onSuccess: () => void }) {
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError("");
    const data = new FormData(event.currentTarget);
    try {
      await request("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username: data.get("username"), password: data.get("password") }),
      });
      onSuccess();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Ошибка входа");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="admin-login">
      <a href="/" className="admin-login__brand">
        <span className="focus-dot" /> AZIZ
      </a>
      <form onSubmit={submit}>
        <p>Личный кабинет</p>
        <h1>Вход для Азиза</h1>
        <label>
          Логин
          <input name="username" autoComplete="username" required />
        </label>
        <label>
          Пароль
          <input name="password" type="password" autoComplete="current-password" required />
        </label>
        {error && <div className="admin-error" role="alert">{error}</div>}
        <button type="submit" disabled={busy}>{busy ? "Вхожу…" : "Войти"}</button>
      </form>
    </main>
  );
}

type EditablePhoto = Photo & {
  titleRu: string;
  titleEn: string;
  descriptionRu: string;
  descriptionEn: string;
  altRu: string;
  altEn: string;
};

function toEditable(photo: Photo): EditablePhoto {
  return {
    ...photo,
    titleRu: photo.title.ru,
    titleEn: photo.title.en,
    descriptionRu: photo.description.ru,
    descriptionEn: photo.description.en,
    altRu: photo.alt.ru,
    altEn: photo.alt.en,
  };
}

function PhotoEditor({ photo, index, total, onSaved, onDelete, onMove }: {
  photo: Photo;
  index: number;
  total: number;
  onSaved: (photo: Photo) => void;
  onDelete: (id: string) => void;
  onMove: (index: number, delta: number) => void;
}) {
  const [draft, setDraft] = useState(() => toEditable(photo));
  const [status, setStatus] = useState("");

  useEffect(() => setDraft(toEditable(photo)), [photo]);

  const field = (key: keyof EditablePhoto, value: string | boolean) => setDraft((current) => ({ ...current, [key]: value }));

  async function save() {
    setStatus("Сохраняю…");
    try {
      const data = await request<{ photo: Photo }>(`/api/admin/photos/${photo.id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          titleRu: draft.titleRu,
          titleEn: draft.titleEn,
          descriptionRu: draft.descriptionRu,
          descriptionEn: draft.descriptionEn,
          altRu: draft.altRu,
          altEn: draft.altEn,
          published: draft.published,
          featured: draft.featured,
        }),
      });
      onSaved(data.photo);
      setStatus("Сохранено");
    } catch (reason) {
      setStatus(reason instanceof Error ? reason.message : "Ошибка");
    }
  }

  async function remove() {
    if (!window.confirm(`Удалить «${draft.titleRu}»? Файл будет удалён с сервера.`)) return;
    try {
      await request(`/api/admin/photos/${photo.id}`, { method: "DELETE" });
      onDelete(photo.id);
    } catch (reason) {
      setStatus(reason instanceof Error ? reason.message : "Ошибка удаления");
    }
  }

  return (
    <article className="admin-photo">
      <div className="admin-photo__preview">
        <img src={photo.variants.thumb} alt="" />
        <span>{String(index + 1).padStart(2, "0")}</span>
      </div>
      <div className="admin-photo__fields">
        <div className="admin-grid-2">
          <label>Название RU<input value={draft.titleRu} onChange={(event) => field("titleRu", event.target.value)} /></label>
          <label>Название EN<input value={draft.titleEn} onChange={(event) => field("titleEn", event.target.value)} /></label>
        </div>
        <div className="admin-grid-2">
          <label>Описание RU<textarea value={draft.descriptionRu} onChange={(event) => field("descriptionRu", event.target.value)} /></label>
          <label>Описание EN<textarea value={draft.descriptionEn} onChange={(event) => field("descriptionEn", event.target.value)} /></label>
        </div>
        <div className="admin-grid-2">
          <label>Alt RU<input value={draft.altRu} onChange={(event) => field("altRu", event.target.value)} /></label>
          <label>Alt EN<input value={draft.altEn} onChange={(event) => field("altEn", event.target.value)} /></label>
        </div>
        <div className="admin-photo__options">
          <label><input type="checkbox" checked={draft.published} onChange={(event) => field("published", event.target.checked)} /> Опубликовано</label>
          <label><input type="checkbox" checked={draft.featured} onChange={(event) => field("featured", event.target.checked)} /> Избранное</label>
        </div>
        <div className="admin-photo__actions">
          <button type="button" onClick={() => onMove(index, -1)} disabled={index === 0} aria-label="Поднять выше">↑</button>
          <button type="button" onClick={() => onMove(index, 1)} disabled={index === total - 1} aria-label="Опустить ниже">↓</button>
          <button className="admin-button-primary" type="button" onClick={save}>Сохранить</button>
          <button className="admin-button-danger" type="button" onClick={remove}>Удалить</button>
          <span aria-live="polite">{status}</span>
        </div>
      </div>
    </article>
  );
}

const settingGroups = [
  ["Главный экран", ["hero_eyebrow_ru", "hero_eyebrow_en", "hero_title_ru", "hero_title_en", "hero_line_ru", "hero_line_en"]],
  ["Вступление", ["intro_title_ru", "intro_title_en", "intro_body_ru", "intro_body_en"]],
  ["Об авторе", ["about_title_ru", "about_title_en", "about_body_ru", "about_body_en"]],
  ["Контакт", ["contact_title_ru", "contact_title_en", "contact_body_ru", "contact_body_en"]],
  ["Ссылки", ["instagram", "telegram"]],
] as const;

const settingLabels: Record<string, string> = {
  hero_eyebrow_ru: "Строка над заголовком RU",
  hero_eyebrow_en: "Строка над заголовком EN",
  hero_title_ru: "Имя RU",
  hero_title_en: "Имя EN",
  hero_line_ru: "Главная фраза RU",
  hero_line_en: "Главная фраза EN",
  intro_title_ru: "Заголовок RU",
  intro_title_en: "Заголовок EN",
  intro_body_ru: "Текст RU",
  intro_body_en: "Текст EN",
  about_title_ru: "Заголовок RU",
  about_title_en: "Заголовок EN",
  about_body_ru: "Текст RU",
  about_body_en: "Текст EN",
  contact_title_ru: "Заголовок RU",
  contact_title_en: "Заголовок EN",
  contact_body_ru: "Текст RU",
  contact_body_en: "Текст EN",
  instagram: "Instagram URL",
  telegram: "Telegram URL",
};

function Dashboard({ onLogout }: { onLogout: () => void }) {
  const [photos, setPhotos] = useState<Photo[]>([]);
  const [settings, setSettings] = useState<SiteSettings>({});
  const [tab, setTab] = useState<"photos" | "text">("photos");
  const [status, setStatus] = useState("");

  useEffect(() => {
    Promise.all([
      request<{ photos: Photo[] }>("/api/admin/photos"),
      request<{ settings: SiteSettings }>("/api/admin/settings"),
    ])
      .then(([photoData, settingsData]) => {
        setPhotos(photoData.photos);
        setSettings(settingsData.settings);
      })
      .catch((reason) => setStatus(reason instanceof Error ? reason.message : "Ошибка загрузки"));
  }, []);

  async function logout() {
    await request("/api/auth/logout", { method: "POST" });
    onLogout();
  }

  async function upload(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setStatus("Обрабатываю фотографию…");
    try {
      const data = await request<{ photo: Photo }>("/api/admin/photos", { method: "POST", body: new FormData(event.currentTarget) });
      setPhotos((current) => [...current, data.photo]);
      event.currentTarget.reset();
      setStatus("Фотография добавлена");
    } catch (reason) {
      setStatus(reason instanceof Error ? reason.message : "Ошибка загрузки");
    }
  }

  async function move(index: number, delta: number) {
    const next = [...photos];
    const target = index + delta;
    if (target < 0 || target >= next.length) return;
    [next[index], next[target]] = [next[target], next[index]];
    setPhotos(next);
    try {
      const data = await request<{ photos: Photo[] }>("/api/admin/photos/reorder", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ids: next.map((photo) => photo.id) }),
      });
      setPhotos(data.photos);
      setStatus("Порядок сохранён");
    } catch (reason) {
      setStatus(reason instanceof Error ? reason.message : "Ошибка порядка");
    }
  }

  async function saveSettings() {
    setStatus("Сохраняю тексты…");
    try {
      const data = await request<{ settings: SiteSettings }>("/api/admin/settings", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(settings),
      });
      setSettings(data.settings);
      setStatus("Тексты сохранены");
    } catch (reason) {
      setStatus(reason instanceof Error ? reason.message : "Ошибка сохранения");
    }
  }

  return (
    <div className="admin-shell">
      <header className="admin-header">
        <a href="/" className="admin-header__brand"><span className="focus-dot" /> AZIZ / ADMIN</a>
        <nav aria-label="Разделы кабинета">
          <button className={tab === "photos" ? "is-active" : ""} type="button" onClick={() => setTab("photos")}>Фотографии</button>
          <button className={tab === "text" ? "is-active" : ""} type="button" onClick={() => setTab("text")}>Тексты и ссылки</button>
        </nav>
        <button type="button" onClick={logout}>Выйти</button>
      </header>

      <main className="admin-main">
        <div className="admin-main__intro">
          <div>
            <p>Личный кабинет</p>
            <h1>{tab === "photos" ? "Портфолио" : "Тексты сайта"}</h1>
          </div>
          <span aria-live="polite">{status}</span>
        </div>

        {tab === "photos" ? (
          <>
            <form className="admin-upload" onSubmit={upload}>
              <div>
                <h2>Добавить фотографию</h2>
                <p>JPEG, PNG или WebP до 18 МБ. Сайт сам подготовит лёгкие версии.</p>
              </div>
              <label className="admin-file">Выбрать файл<input type="file" name="photo" accept="image/jpeg,image/png,image/webp" required /></label>
              <input name="titleRu" placeholder="Название RU" />
              <input name="titleEn" placeholder="Название EN" />
              <input name="altRu" placeholder="Что изображено — RU" required />
              <input name="altEn" placeholder="What is shown — EN" required />
              <textarea name="descriptionRu" placeholder="Описание RU" />
              <textarea name="descriptionEn" placeholder="Описание EN" />
              <button className="admin-button-primary" type="submit">Загрузить</button>
            </form>
            <section className="admin-photo-list" aria-label="Фотографии портфолио">
              {photos.map((photo, index) => (
                <PhotoEditor
                  key={photo.id}
                  photo={photo}
                  index={index}
                  total={photos.length}
                  onSaved={(updated) => setPhotos((current) => current.map((item) => item.id === updated.id ? updated : item))}
                  onDelete={(id) => setPhotos((current) => current.filter((item) => item.id !== id))}
                  onMove={move}
                />
              ))}
            </section>
          </>
        ) : (
          <section className="admin-settings">
            {settingGroups.map(([title, keys]) => (
              <fieldset key={title}>
                <legend>{title}</legend>
                <div className="admin-grid-2">
                  {keys.map((key) => {
                    const long = key.includes("body");
                    return (
                      <label key={key}>
                        {settingLabels[key]}
                        {long ? (
                          <textarea value={settings[key] || ""} onChange={(event) => setSettings((current) => ({ ...current, [key]: event.target.value }))} />
                        ) : (
                          <input value={settings[key] || ""} onChange={(event) => setSettings((current) => ({ ...current, [key]: event.target.value }))} />
                        )}
                      </label>
                    );
                  })}
                </div>
              </fieldset>
            ))}
            <button className="admin-button-primary" type="button" onClick={saveSettings}>Сохранить тексты</button>
          </section>
        )}
      </main>
    </div>
  );
}

export default function AdminApp() {
  const [authenticated, setAuthenticated] = useState<boolean | null>(null);

  useEffect(() => {
    request<{ authenticated: boolean }>("/api/admin/session")
      .then((data) => setAuthenticated(data.authenticated))
      .catch(() => setAuthenticated(false));
  }, []);

  if (authenticated === null) return <div className="admin-boot">AZIZ / ADMIN</div>;
  if (!authenticated) return <Login onSuccess={() => setAuthenticated(true)} />;
  return <Dashboard onLogout={() => setAuthenticated(false)} />;
}
