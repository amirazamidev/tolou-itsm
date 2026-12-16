FROM rust:1.100.1-bookworm@sha256:e8e9a26557403bec5a37ba8b0c3f57ec0992f984ade7dee820071ab418a86b85 AS builder
WORKDIR /src
ADD crates.tar.gz /src/vendor/
COPY db/ db/
COPY app/ app/
WORKDIR /src/app
ARG JOBS=2
RUN cargo build --release --frozen --jobs "$JOBS" --bin tolou-itsm && strip target/release/tolou-itsm

FROM debian:bookworm-slim@sha256:e67eeead736ff7bbe258ef088bff683635c561b1fcfefad0806c1df4ab49ce0e
WORKDIR /srv/tolou
COPY --from=builder /etc/ssl/certs/ca-certificates.crt /etc/ssl/certs/ca-certificates.crt
COPY --from=builder /src/app/target/release/tolou-itsm /usr/local/bin/tolou
COPY app/public/ public/
COPY app/resources/views/ resources/views/
RUN mkdir -p storage/logs storage/app/private storage/app/public storage/framework/cache storage/framework/views storage/framework/sessions && chown -R 10001:10001 storage
USER 10001:10001
ENTRYPOINT ["/usr/local/bin/tolou"]
