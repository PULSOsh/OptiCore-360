module.exports = {
  apps: [
    {
      name: "pulso-erp-api",
      script: "./backend/dist/src/index.js",
      instances: "max", // Run in cluster mode
      exec_mode: "cluster",
      env: {
        NODE_ENV: "production",
      }
    },
    {
      name: "pulso-erp-worker",
      script: "./backend/dist/src/worker.js",
      instances: 1, // Start with 1 worker
      env: {
        NODE_ENV: "production",
      }
    }
  ]
};
