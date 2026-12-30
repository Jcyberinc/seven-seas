FROM nginx:1.27-alpine

# Railway injects PORT at runtime. The nginx image expands it from the
# template into /etc/nginx/conf.d/default.conf before starting.
ENV PORT=8080
EXPOSE 8080

COPY nginx/default.conf.template /etc/nginx/templates/default.conf.template
COPY . /usr/share/nginx/html
