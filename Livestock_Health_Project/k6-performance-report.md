# k6 Performance Test Report

**Run date:** 2026-12-03  
**Application:** Livestock Health API, running locally at `http://localhost:5298`  
**Tool:** Grafana k6 v2.4.0  
**Test script:** [k6-clinics.js](./k6-clinics.js)

## Scope and workload

The test exercised `GET /api/auth/clinics`, a public, read-only endpoint. It ran 5 virtual users for 30 seconds, with a 1-second pause between requests. The run completed 150 iterations and issued 150 HTTP requests.

The script checked for HTTP 200 responses, JSON content, and a non-empty clinic list. Its thresholds were p95 request duration below 500 ms, failed requests below 1%, and checks passing above 99%.

## Results

| Metric | Result |
| --- | ---: |
| Requests | 150 |
| Request rate | 4.96 requests/second |
| Failed requests | 0 (0%) |
| Checks passed | 450/450 (100%) |
| Average request duration | 2.17 ms |
| Median request duration | 1.54 ms |
| p90 request duration | 3.72 ms |
| p95 request duration | 5.68 ms |
| Maximum request duration | 16.77 ms |

All configured thresholds passed.

## Interpretation and limitations

The endpoint responded quickly and consistently under this short, low-concurrency run. These figures are a local baseline, not a production capacity estimate or service-level guarantee.

`GET /api/auth/clinics` caches its database result in application memory for 10 minutes. Repeated requests therefore primarily measure the cached application and HTTP path, not sustained database query performance. This test also did not cover authenticated workflows, writes, the frontend, resource usage, or higher concurrency and longer-duration behavior.

## Suggested follow-up

For a broader performance assessment, test representative authenticated read endpoints with a dedicated test account and controlled data, then increase concurrency and duration gradually. Capture server CPU and memory alongside response-time and error metrics. Keep write tests isolated to disposable test data.
