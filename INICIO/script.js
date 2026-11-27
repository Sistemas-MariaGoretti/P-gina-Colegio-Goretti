// script.js

// === FUNCIONES AUXILIARES ===

// Escapar HTML para prevenir XSS
function escapeHTML(str) {
  if (typeof str !== 'string') return '';
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

// Validar que una URL sea segura (solo http/https)
function isValidImageUrl(url) {
  if (!url) return false;
  try {
    const u = new URL(url, window.location.href);
    return u.protocol === 'http:' || u.protocol === 'https:';
  } catch {
    return false;
  }
}

// Manejo de imágenes con fallback
function handleImageError(img) {
  img.onerror = function () {
    this.src = "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 400 250' fill='%23F8FAFC'%3E%3Crect width='100%25' height='100%25' fill='%23E2E8F0'/%3E%3Ctext x='50%25' y='50%25' dominant-baseline='middle' text-anchor='middle' font-family='Poppins, sans-serif' font-size='20' fill='%23B91C1C'%3EMaría Goretti%3C/text%3E%3C/svg%3E";
    this.alt = 'Imagen no disponible';
  };
}

// Si una imagen no carga (por ejemplo, fotos antiguas guardadas en Cloudinary),
// muestra el logo del colegio en lugar del ícono de imagen rota
document.addEventListener('error', function (e) {
  const img = e.target;
  if (!img || img.tagName !== 'IMG' || img.dataset.respaldo) return;
  img.dataset.respaldo = '1';
  img.src = 'imagenes/logo-iem.png';
  img.style.objectFit = 'contain';
  img.style.backgroundColor = '#f1f5f9';
  img.style.padding = '1.5rem';
}, true);

// Devuelve una ruta de imagen segura para poner en el HTML;
// si no hay imagen o no es válida, usa el logo del colegio
function urlImagen(url) {
  return isValidImageUrl(url) ? escapeHTML(url) : 'imagenes/logo-iem.png';
}

// Lee el número de la publicación de la dirección (?id=123);
// devuelve null si no es un número
function idDeLaUrl() {
  const id = new URLSearchParams(window.location.search).get('id');
  return /^\d+$/.test(id || '') ? id : null;
}

// Pide datos al servidor y avisa si respondió con error
async function obtenerJSON(url) {
  const res = await fetch(url);
  if (!res.ok) {
    throw new Error(`El servidor respondió ${res.status} para ${url}`);
  }
  return res.json();
}

// Fetch con reintentos
async function fetchWithRetry(url, retries = 3, delay = 1000) {
  for (let i = 0; i < retries; i++) {
    try {
      console.log(`[INFO] URL solicitada: ${url}`);
      const response = await fetch(url);
      console.log(`[INFO] Estado de la respuesta: ${response.status}`);

      if (!response.ok) {
        let errorMsg = `HTTP error! status: ${response.status}`;
        if (response.status === 401) {
          errorMsg = 'Error de autenticación: El token de Airtable podría haber expirado.';
        } else {
          try {
            const errorData = await response.json();
            errorMsg += ` - ${JSON.stringify(errorData)}`;
          } catch (e) {
            errorMsg += ` - ${response.statusText}`;
          }
        }
        throw new Error(errorMsg);
      }
      const data = await response.json();
      console.log('[INFO] Datos recibidos:', data);
      return data;
    } catch (error) {
      console.warn(`[WARN] Reintentando ${url} (${i + 1}/${retries})...`);
      if (i < retries - 1) {
        await new Promise(resolve => setTimeout(resolve, delay));
        continue;
      }
      console.error(`[ERROR] Error final al cargar ${url}:`, error);
      throw error;
    }
  }
}


async function cargarNoticias() {

  const contenedor = document.getElementById("contenedor-noticias1");
  if (!contenedor) return;

  contenedor.innerHTML = "<p>Cargando...</p>";

  try {

    const noticias = await obtenerJSON("admin/obtener_publicaciones.php?tipo=1");

    contenedor.innerHTML = "";

    noticias.slice(0,3).forEach(noticia => {

      const tarjeta = document.createElement("div");
      tarjeta.className = "col-md-6 col-lg-4";

      tarjeta.innerHTML = `
        <div class="card card-modern h-100 shadow-sm">

<img src="${urlImagen(noticia.imagen)}" 
class="card-img-top" 
alt="${escapeHTML(noticia.titulo)}">

          <div class="card-body d-flex flex-column">

            <h5>${escapeHTML(noticia.titulo)}</h5>
            <p>${escapeHTML(noticia.descripcion)}</p>

            <a href="noticia.html?id=${encodeURIComponent(noticia.id)}" 
               class="btn btn-primary btn-sm mt-auto">
              Leer más
            </a>

          </div>
        </div>
      `;

      contenedor.appendChild(tarjeta);
    });

  } catch (err) {
    contenedor.innerHTML = "Error cargando noticias";
  }
}

// EJECUTAR CUANDO CARGUE LA PAGINA
document.addEventListener("DOMContentLoaded", function () {

  if (document.getElementById("detalle-noticia")) {
    cargarDetalleNoticia();
  }

  else if (document.getElementById("contenedor-noticias") && window.location.pathname.includes("listado")) {
    cargarListadoNoticias();
  }

  else if (document.getElementById("contenedor-noticias1")) {
    cargarNoticias(); // 👈 index
  }

});

//detalle//
async function cargarDetalleNoticia() {

  const contenedor = document.getElementById("detalle-noticia");
  if (!contenedor) return;

  const id = idDeLaUrl();

  if (!id) {
    contenedor.innerHTML = "<p>Noticia no encontrada</p>";
    return;
  }

  contenedor.innerHTML = "<p>Cargando...</p>";

  try {

    const noticia = await obtenerJSON(`admin/obtener_publicaciones.php?id=${id}`);

    if (!noticia || noticia.error) {
      contenedor.innerHTML = "<p>Noticia no encontrada</p>";
      return;
    }

    let galeria = "";

    if (noticia.imagenes && noticia.imagenes.length > 0) {
      noticia.imagenes.forEach(img => {
        galeria += `
          <div class="col-md-4 mb-3">
            <img src="${urlImagen(img)}" class="img-fluid rounded shadow" alt="Foto de la galería: ${escapeHTML(noticia.titulo)}">
          </div>
        `;
      });
    }

    contenedor.innerHTML = `
      <h1 class="mb-4">${escapeHTML(noticia.titulo)}</h1>
      ${noticia.imagen ? `<img src="${urlImagen(noticia.imagen)}" class="img-fluid mb-4" alt="${escapeHTML(noticia.titulo)}">` : ""}
      <p style="white-space: pre-line;">${escapeHTML((noticia.contenido || "").trim() || noticia.descripcion || "")}</p>

      ${galeria ? `<h4 class="mt-5">Galería</h4><div class="row">${galeria}</div>` : ""}
    `;

  } catch (error) {
    contenedor.innerHTML = "<p>Error cargando la noticia</p>";
    console.error(error);
  }
}
// LISTAR TODAS LAS NOTICIAS EN listado_noticias.html
async function cargarListadoNoticias() {

  const contenedor = document.getElementById("contenedor-noticias");
  if (!contenedor) return;

  contenedor.innerHTML = "<p>Cargando noticias...</p>";

  try {

    const noticias = await obtenerJSON("admin/obtener_publicaciones.php?tipo=1");

    contenedor.innerHTML = "";

    noticias.forEach(noticia => {

      const tarjeta = document.createElement("div");
      tarjeta.className = "col-md-6 col-lg-4";

      tarjeta.innerHTML = `
        <div class="card card-modern h-100 shadow-sm">

          <img src="${urlImagen(noticia.imagen)}" 
               class="card-img-top" 
               alt="${escapeHTML(noticia.titulo)}">

          <div class="card-body d-flex flex-column">

            <h5 class="card-title">${escapeHTML(noticia.titulo)}</h5>

            <p class="card-text">${escapeHTML(noticia.descripcion)}</p>

            <a href="noticia.html?id=${encodeURIComponent(noticia.id)}" 
               class="btn btn-primary btn-sm mt-auto">
              Leer más
            </a>

          </div>

        </div>
      `;

      contenedor.appendChild(tarjeta);

    });

  } catch (error) {
    contenedor.innerHTML = "<p>Error cargando noticias</p>";
    console.error(error);
  }
}

// MOSTRAR ACTIVIDADES EN INDEX (SOLO 3 MÁS RECIENTES)
async function cargarCurriculares() {

  const contenedor = document.getElementById("contenedor-curriculares");
  if (!contenedor) return;

  contenedor.innerHTML = "<p>Cargando comunicados...</p>";

  try {

    const curriculares = await obtenerJSON("admin/obtener_publicaciones.php?tipo=2");

    contenedor.innerHTML = "";

    curriculares.slice(0, 3).forEach(item => {

      const tarjeta = document.createElement("div");
      tarjeta.className = "col-md-6 col-lg-4";

      tarjeta.innerHTML = `
        <div class="card card-modern h-100 shadow-sm">

          <img src="${urlImagen(item.imagen)}"
               class="card-img-top"
               alt="${escapeHTML(item.titulo)}">

          <div class="card-body d-flex flex-column">

            <h5>${escapeHTML(item.titulo)}</h5>
            <p>${escapeHTML(item.descripcion)}</p>

            <a href="curiculares.html?id=${encodeURIComponent(item.id)}" 
               class="btn btn-primary btn-sm mt-auto">
              Ver comunicado
            </a>

          </div>
        </div>
      `;

      contenedor.appendChild(tarjeta);
    });

  } catch (error) {
    contenedor.innerHTML = "<p>Error cargando comunicados</p>";
    console.error(error);
  }
}


// EJECUTAR SEGÚN LA PÁGINA 
document.addEventListener("DOMContentLoaded", function () {

  if (document.getElementById("detalle-curricular")) {
    cargarDetalleCurricular();
  }

  else if (document.getElementById("contenedor-curriculares-listado") && window.location.pathname.includes("listado")) {
    cargarListadoCurriculares();
  }

  else if (document.getElementById("contenedor-curriculares")) {
    cargarCurriculares(); // 👈 index
  }

});


// DETALLE DE ACTIVIDAD
async function cargarDetalleCurricular() {

  const contenedor = document.getElementById("detalle-curricular");
  if (!contenedor) return;

  const id = idDeLaUrl();

  if (!id) {
    contenedor.innerHTML = "<p>Comunicado no encontrado</p>";
    return;
  }

  contenedor.innerHTML = "<p>Cargando...</p>";

  try {

    const item = await obtenerJSON(`admin/obtener_publicaciones.php?id=${id}`);

    if (!item || item.error) {
      contenedor.innerHTML = "<p>Comunicado no encontrado</p>";
      return;
    }

    let galeria = "";

    if (item.imagenes && item.imagenes.length > 0) {
      item.imagenes.forEach(img => {
        galeria += `
          <div class="col-md-4 mb-3">
            <img src="${urlImagen(img)}" class="img-fluid rounded shadow" alt="Foto de la galería: ${escapeHTML(item.titulo)}">
          </div>
        `;
      });
    }

    contenedor.innerHTML = `
      <h1 class="mb-4">${escapeHTML(item.titulo)}</h1>

      ${item.imagen ? `<img src="${urlImagen(item.imagen)}" class="img-fluid mb-4" alt="${escapeHTML(item.titulo)}">` : ""}

      <p style="white-space: pre-line;">${escapeHTML((item.contenido || "").trim() || item.descripcion || "")}</p>

      ${galeria ? `<h4 class="mt-5">Galería</h4><div class="row">${galeria}</div>` : ""}
    `;

  } catch (error) {
    contenedor.innerHTML = "<p>Error cargando el comunicado</p>";
    console.error(error);
  }
}

// LISTAR TODAS LAS ACTIVIDADES (PÁGINA LISTADO)
async function cargarListadoCurriculares() {

  const contenedor = document.getElementById("contenedor-curriculares-listado");
  if (!contenedor) return;

  contenedor.innerHTML = "<p>Cargando comunicados...</p>";

  try {

    const curriculares = await obtenerJSON("admin/obtener_publicaciones.php?tipo=2");

    contenedor.innerHTML = "";

    curriculares.forEach(item => {

      const tarjeta = document.createElement("div");
      tarjeta.className = "col-md-6 col-lg-4";

      tarjeta.innerHTML = `
        <div class="card card-modern h-100 shadow-sm">

          <img src="${urlImagen(item.imagen)}" 
               class="card-img-top"
               alt="${escapeHTML(item.titulo)}">

          <div class="card-body d-flex flex-column">

            <h5>${escapeHTML(item.titulo)}</h5>

            <p>${escapeHTML(item.descripcion)}</p>

            <a href="curiculares.html?id=${encodeURIComponent(item.id)}" 
               class="btn btn-primary btn-sm mt-auto">
              Ver comunicado
            </a>

          </div>

        </div>
      `;

      contenedor.appendChild(tarjeta);

    });

  } catch (error) {
    contenedor.innerHTML = "<p>Error cargando comunicados</p>";
    console.error(error);
  }
}



// MOSTRAR CELEBRACIONES EN INDEX
async function cargarConvocatorias() {

  const contenedor = document.getElementById("contenedor-convocatorias1");
  if (!contenedor) return;

  contenedor.innerHTML = "<p>Cargando convocatorias...</p>";

  try {

    const convocatorias = await obtenerJSON("admin/obtener_publicaciones.php?tipo=3");

    contenedor.innerHTML = "";

    convocatorias.slice(0, 3).forEach(item => {

      const tarjeta = document.createElement("div");
      tarjeta.className = "col-md-6 col-lg-4";

      tarjeta.innerHTML = `
        <div class="card card-modern h-100 shadow-sm">

          <img src="${urlImagen(item.imagen)}"
              class="card-img-top"
              alt="${escapeHTML(item.titulo)}">

          <div class="card-body d-flex flex-column">

            <h5>${escapeHTML(item.titulo)}</h5>
            <p>${escapeHTML(item.descripcion)}</p>

            <a href="convocatorias.html?id=${encodeURIComponent(item.id)}"
               class="btn btn-primary btn-sm mt-auto">
              Ver convocatoria
            </a>

          </div>
        </div>
      `;

      contenedor.appendChild(tarjeta);
    });

  } catch (error) {
    contenedor.innerHTML = "<p>Error cargando convocatorias</p>";
    console.error(error);
  }
}


// EJECUTAR
document.addEventListener("DOMContentLoaded", function () {

  if (document.getElementById("detalle-convocatoria")) {
    cargarDetalleConvocatoria();
  }

  else if (document.getElementById("contenedor-convocatorias") && window.location.pathname.includes("listado")) {
    cargarListadoConvocatorias();
  }

  else if (document.getElementById("contenedor-convocatorias1")) {
    cargarConvocatorias();
  }

});


// DETALLE DE CELEBRACIÓN
async function cargarDetalleConvocatoria() {

  const contenedor = document.getElementById("detalle-convocatoria");
  if (!contenedor) return;

  const id = idDeLaUrl();

  if (!id) {
    contenedor.innerHTML = "<p>Convocatoria no encontrada</p>";
    return;
  }

  contenedor.innerHTML = "<p>Cargando...</p>";

  try {

    const item = await obtenerJSON(`admin/obtener_publicaciones.php?id=${id}`);

    if (!item || item.error) {
      contenedor.innerHTML = "<p>Convocatoria no encontrada</p>";
      return;
    }

    let galeria = "";

    if (item.imagenes && item.imagenes.length > 0) {
      item.imagenes.forEach(img => {
        galeria += `
          <div class="col-md-4 mb-3">
            <img src="${urlImagen(img)}" class="img-fluid rounded shadow" alt="Foto de la galería: ${escapeHTML(item.titulo)}">
          </div>
        `;
      });
    }

    contenedor.innerHTML = `
      <h1 class="mb-4">${escapeHTML(item.titulo)}</h1>

      ${item.imagen ? `<img src="${urlImagen(item.imagen)}" class="img-fluid mb-4" alt="${escapeHTML(item.titulo)}">` : ""}

      <p style="white-space: pre-line;">${escapeHTML((item.contenido || "").trim() || item.descripcion || "")}</p>

      ${galeria ? `<h4 class="mt-5">Galería</h4><div class="row">${galeria}</div>` : ""}
    `;

  } catch (error) {
    contenedor.innerHTML = "<p>Error cargando la convocatoria</p>";
    console.error(error);
  }
}
async function cargarListadoConvocatorias() {

  const contenedor = document.getElementById("contenedor-convocatorias");
  if (!contenedor) return;

  contenedor.innerHTML = "<p>Cargando convocatorias...</p>";

  try {

    const convocatorias = await obtenerJSON("admin/obtener_publicaciones.php?tipo=3");

    contenedor.innerHTML = "";

    convocatorias.forEach(item => {

      const tarjeta = document.createElement("div");
      tarjeta.className = "col-md-6 col-lg-4";

      tarjeta.innerHTML = `
        <div class="card card-modern h-100 shadow-sm">

          <img src="${urlImagen(item.imagen)}" 
               class="card-img-top" 
               alt="${escapeHTML(item.titulo)}">

          <div class="card-body d-flex flex-column">

            <h5 class="card-title">${escapeHTML(item.titulo)}</h5>

            <p class="card-text">${escapeHTML(item.descripcion)}</p>

            <a href="convocatorias.html?id=${encodeURIComponent(item.id)}" 
               class="btn btn-primary btn-sm mt-auto">
              Ver convocatoria
            </a>

          </div>

        </div>
      `;

      contenedor.appendChild(tarjeta);

    });

  } catch (error) {
    contenedor.innerHTML = "<p>Error cargando convocatorias</p>";
    console.error(error);
  }
}


//  LISTADO DE CONVOCATORIAS

async function cargarCelebraciones() {

  const contenedor = document.getElementById("contenedor-celebraciones");
  if (!contenedor) return;

  contenedor.innerHTML = "<p>Cargando celebraciones...</p>";

  try {

    const celebraciones = await obtenerJSON("admin/obtener_publicaciones.php?tipo=4");

    contenedor.innerHTML = "";

    celebraciones.slice(0, 3).forEach(item => {

      const tarjeta = document.createElement("div");
      tarjeta.className = "col-md-6 col-lg-4 d-flex";

      tarjeta.innerHTML = `
        <div class="card card-modern w-100 shadow-sm">

          <img src="${urlImagen(item.imagen)}"
               class="card-img-top"
               alt="${escapeHTML(item.titulo)}">

          <div class="card-body d-flex flex-column">
            <h5 class="card-title">${escapeHTML(item.titulo)}</h5>
            <p class="card-text">${escapeHTML(item.descripcion)}</p>

            <a href="celebraciones.html?id=${encodeURIComponent(item.id)}" 
               class="btn btn-primary btn-sm mt-auto">
              Ver celebración
            </a>
          </div>

        </div>
      `;

      contenedor.appendChild(tarjeta);

    });

  } catch (error) {
    contenedor.innerHTML = "<p>Error cargando celebraciones</p>";
    console.error(error);
  }
}
// DETALLE DE CONVOCATORIA

async function cargarDetalleCelebracion() {

  const contenedor = document.getElementById("detalle-celebracion");
  if (!contenedor) return;

  const id = idDeLaUrl();

  if (!id) {
    contenedor.innerHTML = "<p>Celebración no encontrada</p>";
    return;
  }

  contenedor.innerHTML = "<p>Cargando...</p>";

  try {

    const item = await obtenerJSON(`admin/obtener_publicaciones.php?id=${id}`);

    if (!item || item.error) {
      contenedor.innerHTML = "<p>Celebración no encontrada</p>";
      return;
    }

    let galeria = "";

    if (item.imagenes && item.imagenes.length > 0) {
      item.imagenes.forEach(img => {
        galeria += `
          <div class="col-md-4 mb-3">
            <img src="${urlImagen(img)}" class="img-fluid rounded shadow" alt="Foto de la galería: ${escapeHTML(item.titulo)}">
          </div>
        `;
      });
    }

    contenedor.innerHTML = `
      <h1 class="mb-4">${escapeHTML(item.titulo)}</h1>

      ${item.imagen ? `<img src="${urlImagen(item.imagen)}" class="img-fluid mb-4" alt="${escapeHTML(item.titulo)}">` : ""}

      <p style="white-space: pre-line;">${escapeHTML((item.contenido || "").trim() || item.descripcion || "")}</p>

      ${galeria ? `<h4 class="mt-5">Galería</h4><div class="row">${galeria}</div>` : ""}
    `;

  } catch (error) {
    contenedor.innerHTML = "<p>Error cargando la celebración</p>";
    console.error(error);
  }
}

async function cargarListadoCelebraciones() {

  const contenedor = document.getElementById("contenedor-celebraciones-listado");
  if (!contenedor) return;

  contenedor.innerHTML = "<p>Cargando celebraciones...</p>";

  try {

    const celebraciones = await obtenerJSON("admin/obtener_publicaciones.php?tipo=4");

    contenedor.innerHTML = "";

    celebraciones.forEach(item => {

      const tarjeta = document.createElement("div");
      tarjeta.className = "col-md-6 col-lg-4 d-flex";

      tarjeta.innerHTML = `
        <div class="card card-modern w-100 shadow-sm">

          <img src="${urlImagen(item.imagen)}" 
               class="card-img-top"
               alt="${escapeHTML(item.titulo)}">

          <div class="card-body d-flex flex-column">
            <h5>${escapeHTML(item.titulo)}</h5>
            <p>${escapeHTML(item.descripcion)}</p>

            <a href="celebraciones.html?id=${encodeURIComponent(item.id)}" 
               class="btn btn-primary btn-sm mt-auto">
              Ver celebración
            </a>
          </div>

        </div>
      `;

      contenedor.appendChild(tarjeta);

    });

  } catch (error) {
    contenedor.innerHTML = "<p>Error cargando celebraciones</p>";
    console.error(error);
  }
}
document.addEventListener("DOMContentLoaded", function () {

  if (document.getElementById("detalle-celebracion")) {
    cargarDetalleCelebracion();
  }

  else if (document.getElementById("contenedor-celebraciones-listado") && window.location.pathname.includes("listado")) {
    cargarListadoCelebraciones();
  }

  else if (document.getElementById("contenedor-celebraciones")) {
    cargarCelebraciones();
  }

});

// === INICIALIZACIÓN PRINCIPAL ===

document.addEventListener('DOMContentLoaded', function () {
  console.log('🎓 I.E.M. María Goretti - Sistema cargado correctamente');

  const savedTheme = localStorage.getItem('theme');
  if (savedTheme === 'dark') {
    document.body.classList.add('dark-theme');
  }

  if (typeof AOS !== 'undefined') {
    AOS.init({
      duration: 1000,
      easing: 'ease-in-out',
      once: true,
      mirror: false,
      offset: 100
    });
    console.log('✨ Animaciones AOS inicializadas');
  }

  let lastScrollTop = 0;
  const navbar = document.getElementById('mainNavbar');
  const scrollTopBtn = document.getElementById('scrollTop');

  window.addEventListener('scroll', function () {
    const currentScroll = window.pageYOffset || document.documentElement.scrollTop;

    if (navbar) {
      if (currentScroll > 100) {
        navbar.classList.add('scrolled');
        if (currentScroll > lastScrollTop && currentScroll > 200) {
          navbar.style.transform = 'translateY(-100%)';
        } else {
          navbar.style.transform = 'translateY(0)';
        }
      } else {
        navbar.classList.remove('scrolled');
        navbar.style.transform = 'translateY(0)';
      }
      lastScrollTop = currentScroll <= 0 ? 0 : currentScroll;
    }

    if (scrollTopBtn && currentScroll > 400) {
      scrollTopBtn.classList.toggle('visible', currentScroll > 400);
    }
  }, { passive: true });

  document.querySelectorAll('.navbar a[href^="#"]').forEach(anchor => {
    anchor.addEventListener('click', function (e) {
      e.preventDefault();
      const target = document.querySelector(this.getAttribute('href'));
      if (target) {
        const navbarHeight = navbar ? navbar.offsetHeight : 0;
        const targetPosition = target.offsetTop - navbarHeight - 20;
        window.scrollTo({ top: targetPosition, behavior: 'smooth' });
      }
    });
  });

  if (scrollTopBtn) {
    scrollTopBtn.addEventListener('click', () => {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    });
  }


  const particlesContainer = document.getElementById('particlesContainer');
  if (particlesContainer) {
    function createParticles() {
      particlesContainer.innerHTML = '';
      for (let i = 0; i < 25; i++) {
        setTimeout(() => {
          const particle = document.createElement('div');
          particle.classList.add('particle');
          particle.style.left = Math.random() * 100 + '%';
          particle.style.animationDelay = Math.random() * 8 + 's';
          particle.style.animationDuration = (Math.random() * 12 + 8) + 's';
          const colors = [
            'rgba(220, 38, 39, 0.7)',
            'rgba(255, 255, 255, 0.9)',
            'rgba(30, 64, 175, 0.6)',
            'rgba(248, 113, 113, 0.5)',
            'rgba(59, 130, 246, 0.6)'
          ];
          const color = colors[Math.floor(Math.random() * colors.length)];
          particle.style.background = color;
          particle.style.boxShadow = `0 0 15px ${color}`;
          const size = Math.random() * 6 + 4;
          particle.style.width = size + 'px';
          particle.style.height = size + 'px';
          particlesContainer.appendChild(particle);
          setTimeout(() => particle.parentNode?.removeChild(particle), 12000);
        }, i * 200);
      }
    }
    createParticles();
    setInterval(createParticles, 18000);
  }

  const heroTitle = document.querySelector('.hero h1');
  if (heroTitle) {
    heroTitle.style.opacity = '0';
    setTimeout(() => {
      heroTitle.style.opacity = '1';
      heroTitle.style.animation = 'fadeInUp 1.5s ease-out';
    }, 500);
  }

  const hero = document.querySelector('.hero');
  if (hero) {
    window.addEventListener('scroll', () => {
      const scrolled = window.pageYOffset;
      if (scrolled < hero.offsetHeight) {
        hero.style.transform = `translateY(${-scrolled * 0.3}px)`;
      }
    }, { passive: true });
  }

  const observer = new IntersectionObserver(entries => {
    entries.forEach(entry => {
      if (entry.isIntersecting) entry.target.classList.add('animate');
    });
  });
  document.querySelectorAll('.section').forEach(section => observer.observe(section));

  document.querySelectorAll('img').forEach(handleImageError);
  console.log('🌟 Todos los efectos visuales y contenido dinámico están activos');
});

function toggleTheme() {
  document.body.classList.toggle('dark-theme');
  localStorage.setItem('theme', document.body.classList.contains('dark-theme') ? 'dark' : 'light');
}