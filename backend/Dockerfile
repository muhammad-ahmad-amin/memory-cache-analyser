FROM docker:27-cli AS cli
FROM ubuntu:22.04 AS base
COPY --from=cli /usr/local/bin/docker /usr/local/bin/docker

ENV DEBIAN_FRONTEND=noninteractive
ENV PIN_ROOT=/opt/pin

RUN apt-get update && apt-get install -y --no-install-recommends \
    build-essential \
    g++ \
    make \
    binutils \
    libelf-dev \
    libdw-dev \
    python3 \
    python3-pip \
    curl \
    ca-certificates \
    && rm -rf /var/lib/apt/lists/*

# Pass --build-context pinsdk=/path/to/extracted/pin to reuse a local SDK.
FROM base AS download
RUN mkdir -p /opt/pin && \
    curl --retry 3 --retry-all-errors --max-time 240 -fsSL "https://software.intel.com/sites/landingpage/pintool/downloads/pin-3.30-98830-g1d7b601b3-gcc-linux.tar.gz" -o /tmp/pin.tgz && \
    tar -xzf /tmp/pin.tgz --strip-components=1 -C /opt/pin

FROM scratch AS pinsdk
COPY --from=download /opt/pin/ /

FROM base
COPY --from=pinsdk / /opt/pin/
RUN chmod -R a+rX /opt/pin && chmod +x /opt/pin/pin /opt/pin/intel64/bin/pinbin

WORKDIR /app/backend

COPY api/requirements.txt /app/backend/api/requirements.txt
RUN pip3 install --no-cache-dir -r /app/backend/api/requirements.txt

COPY api api
COPY benchmarks benchmarks
COPY simulator simulator
COPY reporter reporter
COPY pintool pintool
RUN g++ -std=c++17 -O2 reporter/resolve.cpp -ldw -lelf -o reporter/memprof_resolve

# Build C++17 Simulator & run unit tests
RUN make -C /app/backend/simulator clean && make -C /app/backend/simulator && make -C /app/backend/simulator test

# Build Intel Pin Pintool
RUN make -C /app/backend/pintool obj-intel64/memprof_pin.so PIN_ROOT=/opt/pin

ENV PYTHONDONTWRITEBYTECODE=1
EXPOSE 8000

CMD ["sh", "-c", "uvicorn api.server:app --app-dir /app/backend --host 0.0.0.0 --port ${PORT:-8000}"]
