FROM nginx:1.27-alpine

# Railway injects PORT at runtime. The nginx image expands it from the
# template into /etc/nginx/conf.d/default.conf before starting.
ENV PORT=8080
EXPOSE 8080

COPY nginx/default.conf.template /etc/nginx/templates/default.conf.template
COPY index.html game.json /usr/share/nginx/html/
COPY src /usr/share/nginx/html/src
COPY styles /usr/share/nginx/html/styles
COPY assets /usr/share/nginx/html/assets
COPY vendor /usr/share/nginx/html/vendor
