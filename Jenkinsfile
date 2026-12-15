pipeline {
    agent any

    options {
        disableConcurrentBuilds()
        timeout(time: 20, unit: 'MINUTES')
    }

    stages {
        stage('Build & deploy') {
            steps {
                sh 'docker compose -f docker-compose.prod.yml up -d --build'
            }
        }

        stage('Health check') {
            steps {
                sh '''
                    for i in $(seq 1 20); do
                        if curl -fs http://ui-settings/ > /dev/null; then
                            echo "UI is up"
                            exit 0
                        fi
                        sleep 3
                    done
                    echo "UI did not respond"
                    docker logs --tail 50 ui-settings
                    exit 1
                '''
            }
        }
    }

    post {
        always {
            sh 'docker image prune -f'
        }
    }
}
