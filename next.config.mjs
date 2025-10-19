/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  experimental: {
    serverActions: {
      bodySizeLimit: '10mb'
    }
  },
  serverExternalPackages: ['@imgly/background-removal-node', 'onnxruntime-node', 'sharp'],
  images: {
    remotePatterns: [
      {
        protocol: 'https',
        hostname: 'lh3.googleusercontent.com',
        pathname: '/**'
      }
    ]
  },
  webpack: (config, { isServer }) => {
    if (isServer) {
      const externals = Array.isArray(config.externals) ? config.externals : [config.externals].filter(Boolean)
  externals.push('@imgly/background-removal-node', 'onnxruntime-node', 'sharp')
      config.externals = externals
    }

    config.module.rules.push({
      test: /\.node$/,
      use: [
        {
          loader: 'node-loader'
        }
      ]
    })

    return config
  }
}

export default nextConfig



