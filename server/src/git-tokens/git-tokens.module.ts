import { Module } from '@nestjs/common';
import { GitTokensService } from './git-tokens.service';
import { GitTokensController } from './git-tokens.controller';
import { RepoModule } from '../repo/repo.module';

@Module({
  imports: [RepoModule],
  providers: [GitTokensService],
  controllers: [GitTokensController],
})
export class GitTokensModule {}
