# Argo CD

The Argo CD `Application` for this app is **not** defined here. It lives in the
cluster's GitOps repo, `Jeammm/infra-manifest`, at `apps/workloads/archery-tracker.yaml`
(project `apps`, path `k8s/` of this repo, branch `main`, namespace `archery-tracker`,
automated sync with prune + self-heal).

So, to deploy: merge to `main`. CI builds the images, rewrites the image tags in
`k8s/`, and Argo CD syncs.
